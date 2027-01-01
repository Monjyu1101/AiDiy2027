"""Wi-Fi 接続中だけ有効な操縦用スロット。方針は受信したワーカー、実行権限はコアが持つ。"""
import asyncio
import base64
from dataclasses import dataclass
import secrets
import struct

from direct_modules import Target
from direct_program import Worker
from piecar_control import CRAWL_PERCENT
from piecar_devices import COMMANDS
from robo_modules import MAX_BYTES, removal_message
from robo_protocol import Fault, check


NAME = "自律操縦"
INPUT = "観測を更新"
FORMAT = "piecar-wifi-pilot-v1"
DESTINATIONS = frozenset({("前方距離計", "角度を指定"), ("操縦部", "操縦")})
FRESH = .65
SIGNS = ("未取得", "なし", "上", "下", "左", "右")
SENSORS = frozenset({"前方距離計", "床面センサー", "車載カメラ", "操縦部"})


def fields(**properties):
    return dict(type="object", properties=properties, required=list(properties), additionalProperties=False)


OUTPUT = fields(稼働=dict(type="boolean"), 表示=dict(type="string", minLength=1, maxLength=32))
SPEC = {
    INPUT: dict(kind="set", summary="表示を確認した画像番号、指差し、操縦上限を掲示します。解析の選択はリモコン設定を参照します。",
                conditions="同じ接続で登録・起動済みの自律操縦に、新しい車載映像の観測を一度だけ渡します。",
                params=fields(映像番号={"type": "integer", "minimum": 1, "maximum": 0xffffffff, "x-unit": "枚"},
                              指差し=dict(type="string", enum=list(SIGNS)),
                              推力上限={"type": "number", "minimum": .01, "maximum": .30, "x-unit": "1"}),
                returns=OUTPUT, uses=["操縦観測"]),
    "状態を取得": dict(kind="read", summary="操縦中か、最後の判断は何かを返します。",
                    conditions="操縦や自律操縦を開始しません。", params=fields(), returns=OUTPUT, uses=[]),
}

# 選択した方針だけを一時プロセスで起動。接続情報、機器の実体、入出力ハンドルは渡さない。
RUNNER = """
import json, sys
pilot = None
print('{"ready":true}', flush=True)
for line in sys.stdin:
    event = json.loads(line)
    if event["初回"]:
        pilot = 操縦を開始()
    print(json.dumps(pilot(event["観測"]), ensure_ascii=False, allow_nan=False), flush=True)
""".encode("utf-8")


def validate(plan, power):
    if (not isinstance(plan, dict) or plan.keys() != {"表示", "要求"}
            or not isinstance(plan["表示"], str) or not 1 <= len(plan["表示"]) <= 32
            or not plan["表示"].isprintable()):
        raise ValueError("invalid pilot result")
    command = plan["要求"]
    if command is None:
        return
    if not isinstance(command, dict) or command.keys() != {"device", "command", "params"}:
        raise ValueError("invalid loopback request")
    key = command["device"], command["command"]
    if key not in DESTINATIONS:
        raise ValueError("invalid pilot destination")
    params = command["params"]
    check(params, COMMANDS[key[0]][key[1]]["params"])
    if key[0] == "操縦部":
        left, right, seconds = params["左輪推力"], params["右輪推力"], params["操縦秒数"]
        if (not 0 < max(abs(left), abs(right)) <= min(.30, power) or seconds > .16
                or left + right < 0 and not (left == right and left >= -CRAWL_PERCENT / 100 and seconds == .1)):
            raise ValueError("invalid pilot motion")


@dataclass
class Trial:
    info: dict
    worker: Worker | None = None


class Pilot(Target):
    format, max_bytes, commands = FORMAT, MAX_BYTES, SPEC

    def __init__(self, owner):
        super().__init__(owner, NAME)
        self.session = owner.session
        # 署名の更新元は接続ごとに固有。前回の接続で署名済みのプログラムを自動再生しない。
        self.base = secrets.token_hex(32)
        self.frames = {}
        self.epoch = self.used = 0
        self.running = self.issuing = False
        self.intent = None
        self.label = "未登録"

    @property
    def sha(self):
        return self.active["info"]["sha"] if self.active else self.base

    async def prepare(self, info, body):
        release = dict(info=info, data=base64.b64encode(body).decode("ascii"))
        source = await asyncio.to_thread(self.verify, release)
        worker = Worker()
        try:
            await worker.spawn(source + b"\n" + RUNNER, installed=True)
            # 停止中のプロセス起動と、観測ごとの応答期限を分離する。
            if await worker.read(3) != {"ready": True}:
                raise ValueError("invalid pilot startup")
            # 試験用の掲示板だけで検査。実動作・本番の内部状態には引き継がない。
            sample = {"更新番号": 1, "掲示板": {
                "車体": {"通信": "Wi-Fi"},
                "操縦部": {"方向": "停止", "停止理由": "", "左右輪出力率": 0},
                "前方距離計": {"角度": 0, "角度変更中": False, "距離": 100, "経過時間": 10, "近接": False},
                "床面センサー": {"ライン": [0] * 5},
                "車載カメラ": {"映像番号": 1, "顔": None, "顔追従": True, "ジェスチャー操作": True, "指差し": "なし"}},
                "推力上限": .3, "時刻ms": 0}
            for index in range(3):
                if index:
                    sample["掲示板"]["車載カメラ"].update(顔=dict(x=.4, y=.3, w=.2, h=.3), 映像番号=index + 1)
                    sample["時刻ms"] += 200
                validate(await worker.exchange({"初回": not index, "観測": sample}), .3)
            return Trial(info, worker)
        except BaseException:
            await worker.close()
            raise

    async def prepare_removal(self, info):
        await asyncio.to_thread(self.store.verify_signature,
                                removal_message(self.store.device, self.device, info), info["signature"])
        return Trial(info)

    def discard(self, trial):
        if trial.worker:
            self.owner.retire(trial.worker)

    def activate(self, trial):
        info = trial.info
        if trial.worker is None:
            if (info["version"], info["highestVersion"], info["sha"]) != (self.version, self.highest, self.sha):
                raise ValueError("stale removal")
            self.pause("未登録")
            self.active, old, self.worker = None, self.worker, None
            self.owner.retire(old)
            self.owner.changed(NAME, "removed")
            return
        if (trial.worker.process.returncode is not None or self.sha != info["baseSha"]
                or self.highest >= info["version"]):
            raise ValueError("stale pilot")
        self._ready()
        old, self.worker = self.worker, trial.worker
        self.highest, self.active = info["version"], dict(info=info)
        if old:
            self.owner.retire(old)
        self.owner.changed(NAME, "updated")
        self._resume()

    def settings_changed(self, settings):
        # 観測より先に変更が届いた時点で、変更前の指示と連続判定を破棄する。
        if self.running:
            self._brake()
            self.epoch += 1
            self.intent = None
            self.options = None
            self.first = True
            self.up_count = self.neutral = 0
            if self.serial != settings["切替番号"]:
                self.pause("画像解析の切替・停止")
        self.frames.clear()

    def remember(self, number, captured, meta):
        if not meta:
            self.abort("トラッキング終了・停止")
            self.frames.clear()
            return
        serial, state, x, y, w, h, _ = struct.unpack(">I6H", meta)
        settings = self.owner.board.read_values("リモコン")
        if (serial != settings["切替番号"] or not settings["自律操縦"] or settings["音声解析"] != "オフ"
                or (state == 4) == settings["画像認識"]):
            self.abort("画像解析の設定不一致・停止")
            self.frames.clear()
            return
        if state == 4:  # 指差しのみ。顔を検出していない画像に座標はない。
            state = 0
        box = dict(x=x/10000, y=y/10000, w=w/10000, h=h/10000) if state == 1 else None
        self.frames[number] = captured, serial, state, box
        if self.running:
            if serial != self.serial or state not in (0, 1):
                self.abort("トラッキング切替・複数検出・停止")
            elif self.pulse and self._side(box) != self.pulse[1]:
                self._brake()
        if len(self.frames) > 32:
            del self.frames[next(iter(self.frames))]

    @staticmethod
    def _side(box):
        if box is not None:
            center = box["x"] + box["w"]/2
            return -1 if center < .4 else 1 if center > .6 else 0
        return None

    def _brake(self):
        if self.pulse:
            self.session.robot.cancel_loopback("操縦部", self.pulse[0])
            self.pulse = None

    def _frame(self, number):
        frame = self.frames.get(number)
        if (not frame or frame[2] not in (0, 1) or number != self.session.shown
                or not 0 <= self.session.clock() - frame[0] < FRESH):
            raise Fault("PRECONDITION", "最新の車載映像と顔の検出状態を確認してください")
        return frame

    def _ready(self):
        self.check_ready()
        s = self.session
        if not s.require_video or not s.fresh() or s.suspended & SENSORS or s.blocked:
            raise Fault("PRECONDITION", "自律操縦に必要な機器が休止中です")
        self._frame(s.shown)
        self._sensors(s.control.sonar.angle == 0)

    def _resume(self):
        self.epoch += 1
        self.running, self.first = True, True
        self.last_input = self.session.clock()
        self.used = self.session.shown
        self.serial = self.frames[self.used][1]
        self.intent, self.reverse_armed = None, True
        self.options = None
        self.pulse = self.recentering = None
        self.up_count = self.neutral = 0
        self.last_up = -1
        self.label = "観測待ち"
        self.session.history.event(NAME, "稼働開始")

    def resume(self):
        if not self.worker or self.worker.process.returncode is not None:
            raise Fault("PRECONDITION", "自律操縦モジュールを登録してください")
        self._ready()
        self._resume()

    def pause(self, reason="休止中"):
        if self.running:
            self.session.history.event(NAME, "休止")
        self.running = False
        self.epoch += 1
        self.intent = None
        self.label = reason if self.worker else "未登録"

    def status(self):
        return {"稼働": self.running, "表示": self.label}

    def _sensors(self, front):
        s = self.session
        reading = s.read_sensors()
        if not reading.valid_lines:
            raise Fault("PRECONDITION", "床面センサーの形式が不正です")
        if front and (s.control.sonar.angle != 0 or s.control.sonar.moving
                      or not reading.valid_distance or reading.distance < 25
                      or reading.age_ms is None or not 0 <= reading.age_ms <= 500):
            raise Fault("PRECONDITION", "正面の距離を確認してください")
        return reading

    def abort(self, reason):
        if self.running:
            self.session.robot.stop_now()
            self.pause(reason)

    def watch(self):
        if not self.running:
            return
        s = self.session
        if (not s.fresh() or s.clock()-self.last_input >= 1 or s.blocked or s.trial or s.init_failed
                or s.suspended & SENSORS or s.robot.locked):
            return self.abort("操縦の条件外・停止")
        moving = s.control.direction is not None
        try:
            if s.control.sonar.angle != 0 or s.control.sonar.moving:
                self.recentering = s.clock()
            elif (self.recentering is None or s.clock()-self.recentering >= .6):
                # 横向きから復帰した直後だけ、新しい正面の測定を短時間待つ。
                self.recentering = None
                self._sensors(True)
            if moving:
                # 正面を確認して許可したその場回転では首振り中も床・映像を監視。
                # 前進成分を含む場合は従来どおり正面の有効な測定が必要。
                advancing = sum(s.control.thrust or ()) > 0
                reading = self._sensors(advancing or not s.control.sonar.following)
                if advancing and reading.distance <= 65:
                    self._brake()
                    return
                frame = self.frames.get(self.used)
                if not frame or s.clock()-frame[0] >= FRESH:
                    raise Fault("PRECONDITION", "映像の期限切れ")
            else:
                self.pulse = None
                if self.recentering is not None:
                    self._sensors(False)
        except Fault:
            self.abort("センサー・映像を確認")

    def accept(self, params):
        # 入力は同一画像に一度だけ。heartbeat 自体は操縦を駆動しない。
        number = params["映像番号"]
        if not self.running or number <= self.used:
            return self.status()
        try:
            _, serial, _, _ = self._frame(number)
        except Fault:
            self.abort("表示確認の期限切れ・停止")
            raise
        if serial != self.serial:
            self.abort("トラッキング切替・停止")
            return self.status()
        settings = self.owner.board.read_values("リモコン")
        options = settings["顔追従"], settings["ジェスチャー操作"]
        if options != self.options:
            # 前の選択で処理中の観測・動作・連続判定を次の選択へ引き継がない。
            self._brake()
            self.options = options
            self.epoch += 1
            self.first = True
            self.up_count = self.neutral = 0
        if not settings["ジェスチャー操作"]:
            params = dict(params, 指差し="未取得")
        if params["指差し"] not in ("なし", "未取得") and self.pulse and self.pulse[2] != params["指差し"]:
            self._brake()
        self.used = number
        self.last_input = self.session.clock()
        self.intent = self.epoch, params
        return self.status()

    def _sign(self, sign, now):
        # 後方センサーはない。後退は上向きの合図を連続確認した一回だけ。
        if sign == "上":
            self.up_count = self.up_count + 1 if now-self.last_up <= .5 else 1
            self.last_up, self.neutral = now, 0
        else:
            self.up_count = 0
            self.neutral = self.neutral + 1 if sign == "なし" else 0
            if self.neutral >= 3 and now-self.last_up >= .45:
                self.reverse_armed = True

    async def advance(self, sync):
        if not self.intent:
            return
        epoch, params = self.intent
        self.intent = None
        s = self.session
        number = params["映像番号"]
        try:
            captured, _, _, face = self._frame(number)
            data = await self.owner.collect()
            if not self.running or epoch != self.epoch:
                return
            if data["操縦連動"]:
                # 横向きの距離を正面として渡さず、自動復帰前の測距要求との競合を防ぐ。
                self.label = "操縦連動・正面復帰待ち"
                return
            board = data["掲示板"]
            settings = board["リモコン"]
            if not settings["自律操縦"] or settings["音声解析"] != "オフ" or settings["切替番号"] != self.serial:
                return self.abort("画像解析の設定変更・停止")
            board["車載カメラ"] = dict(映像番号=number, 顔=face if settings["画像認識"] else None,
                                       顔追従=settings["顔追従"], ジェスチャー操作=settings["ジェスチャー操作"],
                                       指差し=params["指差し"])
            now, power = s.clock(), params["推力上限"]
            self._sign(params["指差し"], now)
            sample = dict(掲示板=board, 更新番号=data["更新番号"], 時刻ms=round(now*1000), 推力上限=power)
            response = await self.worker.exchange(dict(初回=self.first, 観測=sample))
            if not self.running or epoch != self.epoch:
                return
            validate(response, power)
            self.first, self.label = False, response["表示"]
            request = response["要求"]
            if request is None:
                return
            if not any(self.options):
                return
            drive = request["device"] == "操縦部"
            reverse = False
            if drive:
                p = request["params"]
                reverse = p["左輪推力"] + p["右輪推力"] < 0
                if reverse and (not self.reverse_armed or self.up_count < 3):
                    raise ValueError("unconfirmed reverse")

            def guard():
                # 翻訳プロセスの前後で同じ接続、同じ観測、同じ稼働世代を確認する。
                if (not self.running or epoch != self.epoch or s.id != self.owner.ident or s.blocked
                        or s.trial or s.init_failed or s.suspended & SENSORS or not s.fresh()
                        or s.clock()-now >= .25 or self._frame(number)[0] != captured):
                    raise Fault("PRECONDITION", "操縦の観測期限が切れました")
                reading = self._sensors(drive)
                if drive:
                    front = board["前方距離計"]
                    if (front["角度"] != 0 or front["角度変更中"] or front["距離"] is None
                            or front["近接"] or front["経過時間"] is None or front["経過時間"] > 500
                            or front["距離"] < 25
                            or p["左輪推力"] + p["右輪推力"] > 0 and min(reading.distance, front["距離"]) <= 65):
                        raise Fault("PRECONDITION", "操縦時の距離を確認してください")

            self.issuing = True
            try:
                receipt = await s.robot.loopback(request, allowed=DESTINATIONS, sync=sync, guard=guard)
                if drive:
                    self.pulse = receipt["action"], self._side(face), params["指差し"]
            finally:
                self.issuing = False
            if reverse:
                self.reverse_armed = False
        except Exception:
            # 隔離プロセスの停止・不正応答・古い観測では同じ命令を再試行しない。
            if epoch == self.epoch:
                self.abort("操縦の確認失敗・停止")
