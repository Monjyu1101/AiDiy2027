"""PieCar の固定側。署名アプリの翻訳結果を実行直前に制約と照合する。"""
import json
from pathlib import Path

from piecar_control import HOLD_SECONDS, MAX_PWM_PERCENT, MOTION
from robo_protocol import Fault, Operation, Robot, check

TIMING = {"syncMs": 150, "timeoutMs": 750, "validMs": 450}
COMMANDS = json.loads(Path(__file__).with_name("commands.json").read_text(encoding="utf-8"))
# 署名アプリ自体が誤った変換を返しても別方向への走行は許さない。
DIRECTIONS = {"前進": "F", "後退": "B", "左折": "T", "右折": "U", "左回転": "L", "右回転": "R"}


def snapshot(session):
    reading = session.control.read()
    return dict(車輪指令=session.control.direction, 出力率=session.control.pwm_percent, 停止理由=session.blocked or ("機器初期化失敗" if session.init_failed else ""),
                距離=reading.distance if reading.valid_distance else None,
                経過時間=reading.age_ms if reading.valid_distance else None, ライン=reading.lines,
                試用中=session.trial, 強制停止中=bool(session.robot and session.robot.locked),
                映像確認=session.fresh(), 毎秒枚数=session.fps, モード=session.mode,
                出力上限=session.policy["pwm"] if session.policy else MAX_PWM_PERCENT,
                通知=session.policy["note"] if session.policy else "")


def check_plan(device, command, params, plan):
    if device != "走行部" or not isinstance(plan, dict) or plan.keys() != {"左輪", "右輪", "出力率", "走行秒数"}:
        raise ValueError("invalid motor translation")
    wheels = plan["左輪"], plan["右輪"]
    power, seconds = plan["出力率"], plan["走行秒数"]
    held = command == "走行を保持"
    direction = params["方向"] if held else command
    ceiling = params["出力率"] if held else int(25 * params["速度倍率"] + .5)
    if (direction not in DIRECTIONS or any(type(v) is not int for v in wheels)
            or wheels != MOTION[DIRECTIONS[direction]]
            or type(power) is not int or not 1 <= power <= min(ceiling, MAX_PWM_PERCENT)
            or (held and seconds is not None)
            or (not held and (type(seconds) not in (int, float) or seconds != params["走行秒数"]
                              or not .1 <= seconds <= HOLD_SECONDS))):
        raise ValueError("motor translation violates request")
    return direction, power, seconds


def measured(reading):
    return reading.valid_distance and len(reading.lines) == 5 and set(reading.lines) <= {"0", "1"}


async def validate_translations(worker):
    """接続前に模擬入力を翻訳する。ここには車体、GPIO、動作実行用コールバックを渡さない。"""
    sample = dict(車輪指令=None, 出力率=0, 停止理由="", 距離=18.5, 経過時間=12, ライン="01-10",
                  試用中=True, 強制停止中=False, 映像確認=False, 毎秒枚数=worker.fps,
                  モード="mock", 出力上限=MAX_PWM_PERCENT, 通知="")
    for device, commands in COMMANDS.items():
        for command, spec in commands.items():
            if spec["kind"] == "stop":
                continue  # 固定側の処理。更新アプリに停止を委ねない。
            if spec["kind"] == "read":
                value = await worker.translate(device, command, {}, sample)
                try:
                    check(value, spec["returns"])
                except Fault as exc:
                    raise ValueError("invalid device output") from exc
                continue
            examples = ([{"方向": direction, "出力率": 25} for direction in DIRECTIONS]
                        if command == "走行を保持" else [{"走行秒数": .5, "速度倍率": .5}])
            for params in examples:
                plan = await worker.translate(device, command, params, sample)
                check_plan(device, command, params, plan)


def create_robot(session, ident, worker):
    devices = {key: ("ja", commands) for key, commands in COMMANDS.items()
               if (key != "車載カメラ" or session.require_video) and (key != "液晶" or session.lcd)}

    def sync(seen):
        if seen.keys() - {"車載カメラ"} or seen and (
                not session.require_video or seen["車載カメラ"] > 0xffffffff):
            raise Fault("INVALID_REQUEST", "処理済みの画像番号を確認してください")
        session.synchronize(ident, seen.get("車載カメラ", 0))

    def stop(device):
        if device in (None, "走行部"):
            session.stop(ident)

    async def translate(device, command, params):
        return await worker.translate(device, command, params, snapshot(session))

    def apply(device, command, params, plan):
        direction, power, seconds = check_plan(device, command, params, plan)
        if session.id != ident:
            raise ValueError("expired controller")
        if seconds is not None and (not session.fresh() or session.shown <= session.last_step
                                    or not measured(session.control.read())):
            raise Fault("PRECONDITION", "時間指定には新しい映像と距離・ラインの測定が必要です")
        if not session.drive(ident, direction, power, seconds):
            raise Fault("PRECONDITION", "映像・測定値・休止時間・車体の制限を確認してください")
        control = session.control
        if seconds is not None:
            session.last_step = session.shown

        def halt():
            control.halt(session.clock())

        def poll():
            if session.blocked == "走行期限切れ":
                return None  # 共通側でも同じ期限を監視し expired を返す。
            if session.blocked:
                return "車体の保護停止"
            if seconds is not None:
                if not measured(control.read()):
                    session.blocked = "測定値の欠落"
                    return "測定値の欠落"
                if control.direction is None:
                    return {}
            elif not control.holding:
                return "走行が終了しました"
            return None

        def renew():
            if not session.renew(ident):
                raise Fault("PRECONDITION", "走行を継続できません")

        return Operation(halt, poll, renew if seconds is None else None, lambda: control.until)

    resets = {"走行部": session.reset_wheels}
    if session.require_video:
        resets["車載カメラ"] = session.restart_camera
    if session.sensors:
        resets["前方距離計"] = session.sensors.reset_distance
        resets["床面センサー"] = session.reset_line_sensor
    if session.lcd:
        resets["液晶"] = session.reset_lcd

    def initialize(names):
        if session.trial:
            raise Fault("PRECONDITION", "車体アプリの試用中は初期化できません")
        session.invalidate_frames()
        results = {}
        for name in names:
            try:
                resets[name]()
                results[name] = dict(result="OK", message="")
            except Exception:
                session.init_failed = True
                results[name] = dict(result="NG", message="機器を初期化できません")
        return dict(devices=results)

    initializers = {name: (lambda name=name: initialize((name,))) for name in resets}
    initializers["車体"] = lambda: initialize(resets)

    return Robot("PieCar Direct", devices, translate=translate, apply=apply, sync=sync,
                 stop=stop, timing=TIMING, clock=session.clock, initializers=initializers)
