"""PieCar の共通部品の入出力。モーター停止と GPIO は固定側で管理する。"""
import json
from pathlib import Path
import sys

_here = Path(__file__).resolve().parent
if _here.name == "raspi" and _here.parent.name == "piecar":
    sys.path.insert(0, str(_here.parents[1] / "protocol"))

from piecar_control import HOLD_SECONDS, MAX_PWM_PERCENT, MAX_TURN_ANGLE, Reading, thrust_direction
from piecar_lcd import valid_eyes
from robo_protocol import StateBoard, check

COMMANDS = json.loads(_here.joinpath("commands.json").read_text(encoding="utf-8"))
PARTS = {"操縦部": "操縦状態を取得", "前方距離計": "距離を取得", "床面センサー": "ラインを取得"}
DIRECTIONS = {"前進": "F", "後退": "B", "左折": "T", "右折": "U", "左回転": "L", "右回転": "R"}
MODES = {"drive-v4": "実車", "mock": "模擬", "sensors-v4": "計測", "unavailable": "異常"}


def observation(control, reading):
    left, right = control.thrust or tuple(v / MAX_PWM_PERCENT for v in control.wheel_outputs)
    angle = control.sonar.angle if control.sonar else 0
    following = bool(control.sonar and control.sonar.following)
    if angle is None and not following:
        reading = Reading(None, reading.lines)
    return dict(角度=angle, 角度変更中=bool(control.sonar and control.sonar.moving),
                操縦連動=following,
                車輪指令=control.direction, 出力率=control.pwm_percent, 左輪推力=left, 右輪推力=right,
                左輪出力率=control.wheel_outputs[0], 右輪出力率=control.wheel_outputs[1],
                距離=reading.distance if reading.valid_distance else None, 反射マイクロ秒=reading.echo_us,
                # 旋回中は異なる角度を平均せず、最新の有効な実測とその経過時間を渡す。
                反射履歴=reading.echoes if angle is not None else (), 近接=reading.valid_distance and reading.distance <= 2,
                経過時間=reading.age_ms if reading.valid_distance else None, ライン=reading.lines)


def remote_defaults():
    return dict(前進速度="低速", PC再生=False, 自律操縦=False, 顔追従=False,
                ジェスチャー操作=False, 音声解析="オフ", 反復継続=False)


def state_board(clock, audio=(), *, remote=False):
    # 掲示板だけに指令と実測値の区別を加える。通信上の既存の読み出し項目は変えない。
    schemas = {name: COMMANDS[name][cmd]["returns"] for name, cmd in PARTS.items()}
    # 認証を終えて制御権を持つ方式だけを公開。通信相手のアドレスや接続情報は渡さない。
    schemas["車体"] = dict(type="object", required=["通信"], additionalProperties=False,
                         properties={"通信": dict(type="string", enum=["BT", "Wi-Fi"])})
    for name in audio:
        # 休止中・欠測は null。音声そのものは共有しない。
        bars = dict(type=["array", "null"], minItems=64, maxItems=64,
                    items={"type": "integer", "minimum": 0, "maximum": 255, "x-unit": "1"})
        schemas[name] = dict(type="object", required=["レベル"], additionalProperties=False,
                             properties={"レベル": bars})
    drive = schemas["操縦部"]
    params = COMMANDS["操縦部"]["操縦"]["params"]["properties"]
    props = {**drive["properties"], "左輪推力": params["左輪推力"], "右輪推力": params["右輪推力"]}
    schemas["操縦部"] = {**drive, "properties": props, "required": list(props)}
    # 標準 V4.0 は車速計なし。将来計測できる車体では計測用の定義にする。
    settings = {"リモコン": (COMMANDS["車体"]["リモコン設定を反映"]["returns"],
                         dict(remote_defaults(), 画像認識=False, 切替番号=0))} if remote else None
    return StateBoard(schemas, valid_ms=250, clock=clock, constants={"操縦部": {"車速": None}}, settings=settings)


def combined(board):
    return {key: board[name][key] for name, cmd in PARTS.items()
            for key in COMMANDS[name][cmd]["returns"]["required"]}


def paused_read(device, sample):
    """休止中の部品を実行せず、共通側で停止状態・欠測だけを報告する。"""
    if device == "前方距離計":
        return dict(距離=None, 経過時間=None, 近接=False, 角度=sample["角度"], 角度変更中=sample["角度変更中"])
    if device == "床面センサー":
        return dict(ライン=[None] * 5)
    if device == "操縦部":
        return dict(方向="停止", 出力率=0, 左輪出力率=0, 右輪出力率=0, 停止理由=sample["停止理由"])
    raise ValueError("機器に休止時の状態定義がありません")


def publish(board, ticket, sample, parts):
    for name, command in PARTS.items():
        check(parts[name], COMMANDS[name][command]["returns"])
        validate_read(name, sample, parts[name])
    drive = dict(parts["操縦部"], 左輪推力=sample["左輪推力"], 右輪推力=sample["右輪推力"])
    return board.publish(ticket, {**parts, "操縦部": drive, "車体": {"通信": sample["通信"]}})


def sensor_frame(values):
    lines = "".join("-" if x is None else str(x) for x in values["ライン"])
    return Reading(values["距離"], lines).frame()


def bluetooth_frame(values, enabled):
    lines = "".join("-" if x is None else str(x) for x in values["ライン"])
    reading = Reading(values["距離"], lines)
    if not enabled:
        return reading.bluetooth_frame()
    angle = values["角度"]
    field = "***" if values["角度変更中"] else "???" if angle is None else f"{angle:+03d}"
    if values["操縦連動"]:
        # 3文字の角度欄のまま連動と手動を区別し、近接付きもATT最小長に収める。
        field = "~~~" if values["角度変更中"] else ("L" if angle < 0 else "R") + f"{abs(angle):02d}"
    alert = "!" if values["近接"] else ""
    return reading.bluetooth_frame(field + alert)


def test_frame(sample):
    """部品の単体検査用。実際の掲示板に書き込まない。"""
    direction = next((k for k, v in DIRECTIONS.items() if v == sample["車輪指令"]), "停止")
    drive = {key: sample.get(key, 0) for key in ("出力率", "左輪出力率", "右輪出力率", "左輪推力", "右輪推力")}
    return {"更新番号": 1, "掲示板": {
        "車体": {"通信": sample.get("通信", "Wi-Fi")},
        "操縦部": dict(drive, 方向=direction, 停止理由=sample["停止理由"], 車速=None),
        "前方距離計": dict(距離=sample["距離"], 経過時間=sample["経過時間"],
                     近接=sample["距離"] is not None and sample["距離"] <= 2, 角度=sample.get("角度", 0), 角度変更中=sample.get("角度変更中", False)),
        "床面センサー": dict(ライン=[None if c == "-" else int(c) for c in sample["ライン"]])}}


def check_plan(device, command, params, plan):
    if device == "車体" and command == "リモコン設定を反映":
        if (type(plan) is not dict or plan != params or
                any(type(plan[k]) is not bool for k in ("PC再生", "自律操縦", "顔追従", "ジェスチャー操作", "反復継続"))):
            raise ValueError("invalid analysis settings")
        return plan
    if device == "車体" and command == "タイヤを設定":
        if type(plan) is not dict or plan != params or type(plan.get("有効")) is not bool:
            raise ValueError("invalid wheel setting")
        return plan["有効"]
    if device == "液晶" and command == "表情を設定":
        if (type(plan) is not dict or plan != params or
                not (plan.get("表情") == "通常" or valid_eyes(plan.get("表情")))):
            raise ValueError("invalid eye setting")
        return plan["表情"]
    if device == "スピーカー" and command == "試験再生":
        if (not isinstance(plan, dict) or plan != params or type(plan.get("再生音量")) is not int
                or plan != {"USB識別子": "1233:1719", "再生音量": 30}):
            raise ValueError("invalid speaker test")
        return plan["USB識別子"], plan["再生音量"]
    if device == "スピーカー" and command == "オウム返しを設定":
        if not isinstance(plan, dict) or plan != params or type(plan.get("有効")) is not bool:
            raise ValueError("invalid echo setting")
        return plan["有効"]
    if device == "スピーカー" and command == "再生":
        if not isinstance(plan, dict) or plan != params or type(plan.get("音声番号")) is not int:
            raise ValueError("invalid audio number")
        return plan["音声番号"]
    if device == "前方距離計" and command == "角度を指定":
        if (not isinstance(plan, dict) or plan.keys() != {"角度"} or type(plan["角度"]) is not int
                or abs(plan["角度"]) > MAX_TURN_ANGLE or plan["角度"] != params["角度"]):
            raise ValueError("invalid sonar angle")
        return plan["角度"]
    if (device != "操縦部" or command != "操縦" or not isinstance(plan, dict)
            or plan.keys() != {"左輪推力", "右輪推力", "操縦秒数", "出力上限"}):
        raise ValueError("invalid motor translation")
    thrust = plan["左輪推力"], plan["右輪推力"]
    thrust_direction(thrust)
    limit, seconds = plan["出力上限"], plan["操縦秒数"]
    if (type(limit) is not int or not 1 <= limit <= MAX_PWM_PERCENT
            or type(seconds) not in (int, float) or not .1 <= seconds <= HOLD_SECONDS
            or any(plan[field] != params[field] for field in ("左輪推力", "右輪推力", "操縦秒数"))):
        raise ValueError("motor translation violates request")
    return thrust, seconds, limit


def validate_read(device, sample, result):
    # 確定後も欠測、近接、測定時刻、停止理由を翻訳側で隠させない。
    if device == "前方距離計":
        raw, distance = sample["距離"], result["距離"]
        if (result["角度"] != sample.get("角度", 0)
                or result["角度変更中"] != sample.get("角度変更中", False)
                or (raw is None) != (distance is None) or result["経過時間"] != sample["経過時間"]
                or result["近接"] != (raw is not None and raw <= 2)
                or raw is not None and distance <= 0
                # 単独の近接値を校正で遠方へ移さない。複数回平均でも近接フラグは必須。
                or raw is not None and raw <= 2 < distance
                and not any(us is not None and us * .01715 > 2 for us in sample.get("反射履歴", ()))):
            raise ValueError("unsafe distance")
    elif device == "床面センサー":
        if any((bit == "-") != (value is None) for bit, value in zip(sample["ライン"], result["ライン"])) or (
                sample["ライン"] == "11111" and result["ライン"] != [1] * 5):
            raise ValueError("unsafe lines")
    elif device == "操縦部":
        if (DIRECTIONS.get(result["方向"]) != sample["車輪指令"] or result["出力率"] != sample["出力率"]
                or any(result[k] != sample[k] for k in ("左輪出力率", "右輪出力率", "停止理由"))):
            raise ValueError("unsafe drive status")
    elif device == "車体":
        fixed = {**combined(sample["掲示板"]), **{k: sample[k] for k in ("試用中", "強制停止中", "映像確認", "出力上限")},
                 "操縦連動": sample.get("操縦連動", False), "モード": MODES[sample["モード"]],
                 "オウム返し": sample.get("オウム返し", "未接続"),
                 "再生レベル": sample["掲示板"].get("スピーカー", {}).get("レベル") if sample.get("オウム返し") == "再生中" else None}
        if any(result[k] != v for k, v in fixed.items()):
            raise ValueError("unsafe vehicle status")


class FixedDevices:
    """BT は SD に同梱した部品を接続時にロードする。無線からの差し替えは受け付けない。"""

    def __init__(self, control, mode):
        import piecar_parts
        from piecar_stream import LIVE_WIDTH, LIVE_HEIGHT
        self.parts, self.control, self.mode = piecar_parts, control, mode
        self.board = state_board(control.clock)
        self.camera = piecar_parts.車載カメラ("映像仕様を取得", {}, {"毎秒枚数": 6, "幅": LIVE_WIDTH, "高さ": LIVE_HEIGHT})
        self.screen = piecar_parts.液晶("表示仕様を取得", {}, {})
        check(self.screen, COMMANDS["液晶"]["表示仕様を取得"]["returns"])
        self.acquire()

    def acquire(self):
        ticket = self.board.begin()
        sample = dict(observation(self.control, self.control.read()), 停止理由="", モード=self.mode, 通信="BT",
                      毎秒枚数=self.camera["毎秒枚数"], 試用中=False, 映像確認=False,
                      強制停止中=False, 通知="", 出力上限=MAX_PWM_PERCENT)
        values = {name: getattr(self.parts, name)(command, {}, sample.copy()) for name, command in PARTS.items()}
        frame = publish(self.board, ticket, sample, values)
        if not frame:
            raise RuntimeError("機器状態の取得が遅れました")
        self.control.history.observe(frame)
        return {**sample, **frame}

    def telemetry(self):
        sample = self.acquire()
        result = self.parts.車体("状態を取得", {}, sample)
        validate_read("車体", sample, result)
        return bluetooth_frame(result, self.control.sonar is not None)

    def point(self, angle):
        params = {"角度": angle}
        plan = self.parts.前方距離計("角度を指定", params.copy(), self.acquire())
        target = check_plan("前方距離計", "角度を指定", params, plan)
        self.board.clear()
        self.control.sonar.start(target)
        self.control.history.event("前方距離計", "角度を指定", 角度=target)

    def display(self):
        return self.parts.描画(self.acquire()["掲示板"], self.mode, self.parts.monitor)

    def drive(self, params):
        plan = self.parts.操縦部("操縦", params.copy(), self.acquire())
        return check_plan("操縦部", "操縦", params, plan)
