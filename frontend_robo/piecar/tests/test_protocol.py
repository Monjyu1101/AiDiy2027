"""Robo 0.10.0 の契約、機器別変換、Pi の停止条件。すべて仮想時刻・模擬モーター。"""
import asyncio
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "raspi"))
from serve import Session, Worker, factory_source, receive_requests
from direct_methods import COMMANDS, create_robot
from piecar_control import Control, MockMotor, Reading
from robo_protocol import MAX_LINE, Operation, Robot, VERSION, check, decode, encode, Fault, validate_definition

EXAMPLES = json.loads((ROOT.parent / "protocol/検証/命令定義例.json").read_text(encoding="utf-8"))
PARAMS = {"左輪推力": .5, "右輪推力": .5, "操縦秒数": .5}
JPEG = b"\xff\xd8test\xff\xd9"


class Codec(unittest.TestCase):
    def test_reject_bad_definitions_before_publication(self):
        step = COMMANDS["操縦部"]["操縦"]
        stop = COMMANDS["操縦部"]["停止"]
        params = step["params"]
        speed = params["properties"]["左輪推力"]
        for bad in (dict(stop, params=params), dict(stop, lock=True), dict(stop, scope="all"),
                    dict(stop, kind="st"), dict(step, autoStopMs=True), dict(step, autoStopMs=60001),
                    dict(step, uses=["左右車輪", "左右車輪"]), dict(step, uses=[]),
                    dict(step, params=dict(params, required=[])), dict(step, params=dict(params, additionalProperties=True)),
                    dict(step, params=dict(params, oneOf=[])), dict(step, alternative="run")):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                validate_definition(bad)
        for field in (dict(speed, type=["number", "null"]), dict(speed, maximum=-2), dict(speed, multipleOf=.1),
                      dict(speed, maximum=float("inf")), {"type": "string", "enum": ["前", "前"]}):
            bad = dict(params, properties=dict(params["properties"], 左輪推力=field))
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate_definition(dict(step, params=bad))

    def test_utf8_limit_duplicate_unicode_and_numbers(self):
        doc = {"機器": "右腕", "表示": "前進 %E5%B7%A6 %25 + 100%"}
        self.assertEqual(decode(encode(doc)), doc)
        self.assertEqual(decode(json.dumps(doc).encode() + b"\n"), doc)
        edge = {"x": " " * (MAX_LINE - len(encode({"x": ""})))}
        self.assertEqual(len(encode(edge)), MAX_LINE)
        self.assertEqual(decode(encode(edge)), edge)
        with self.assertRaises(ValueError):
            encode({"x": edge["x"] + " "})
        for bad in (b"{}\n{}\n", b"{} ", b'{"x":1,"\\u0078":2}\n', b'{"x":NaN}\n',
                    b'{"x":1e999}\n', b'{"x":"\\ud800"}\n', b"\xff\n", b" " * MAX_LINE + b"\n"):
            with self.subTest(bad=bad[:32]), self.assertRaises(ValueError):
                decode(bad)

    def test_schema_types_missing_and_extra(self):
        spec = EXAMPLES["左腕"]["姿勢を変更"]["params"]
        pose = {"関節角度": {"肩": -45, "肘": 135}, "所要時間": 100}
        check(pose, spec)
        for bad in (dict(pose, 関節角度={"肩": 0}), dict(pose, 関節角度={"肩": 0, "肘": 136}),
                    dict(pose, 追加=True), dict(pose, 所要時間="100"), dict(pose, 所要時間=100.1)):
            with self.assertRaises(Fault):
                check(bad, spec)
        schema = COMMANDS["床面センサー"]["ラインを取得"]["returns"]
        check({"ライン": [None, 0, 1, 0, 1]}, schema)
        for row in ([0] * 4, [False] * 5, [None] * 6, [2] * 5):
            with self.assertRaises(Fault):
                check({"ライン": row}, schema)


class Requests:
    async def call(self, method, **fields):
        self.number += 1
        reply = await self.robot.handle(dict(id=self.number, method=method, **fields))
        self.assertEqual(reply["id"], self.number)
        self.assertEqual(decode(encode(reply)), reply)
        return reply

    async def ok(self, method, **fields):
        reply = await self.call(method, **fields)
        self.assertEqual(reply["result"], "OK", reply)
        return reply["data"]

    async def ng(self, code, method, **fields):
        reply = await self.call(method, **fields)
        self.assertEqual((reply["result"], reply["data"], reply["error"]["code"]), ("NG", None, code))
        return reply["error"]


class Common(Requests, unittest.IsolatedAsyncioTestCase):
    """同一の試験用コールバックに別の言語や使用箇所を持つ定義を結び付ける。"""

    async def asyncSetUp(self):
        self.number = 0
        self.time = 10.0
        self.calls = []
        self.ended = []
        self.outcome = None

        async def translate(device, command, params):
            self.calls.append((device, command))
            return params

        def apply(device, command, params, plan):
            spec = EXAMPLES[device][command]
            if spec["kind"] == "set":
                return plan
            return Operation(lambda: self.ended.append(device), lambda: self.outcome,
                             (lambda: None) if spec["renewable"] else None)

        self.robot = Robot("機器の試験", {k: ("en" if k == "Right arm" else "ja", v) for k, v in EXAMPLES.items()},
                           translate=translate, apply=apply, stop=lambda device: None, sync=lambda seen: None,
                           timing=dict(syncMs=100, timeoutMs=600, validMs=250), clock=lambda: self.time)
        self.addCleanup(self.robot.close)
        self.listing = await self.ok("listDevices")
        self.tag = (await self.ok("heartbeat"))["sync"]

    async def test_exact_names_idempotent_setting_and_closed_fields(self):
        self.assertEqual(self.listing["version"], "0.10.0")
        self.assertEqual(self.listing["devices"]["Right arm"]["language"], "en")
        info = await self.ok("describeCommand", device="Right arm", command="Raise")
        self.assertEqual(info, EXAMPLES["Right arm"]["Raise"])
        await self.ng("UNKNOWN_COMMAND", "describeCommand", device="Right arm", command="上げる")
        await self.ng("UNKNOWN_DEVICE", "describeCommand", device="%E5%8F%B3%E8%85%95", command="上げる")
        await self.ng("INVALID_REQUEST", "describeCommand", device=" 右腕", command="上げる")
        await self.ng("UNKNOWN_METHOD", "go")
        for name in ("st", "stopAll", "forceStop"):
            await self.ng("UNKNOWN_METHOD", name)
        await self.ng("UNKNOWN_COMMAND", "executeCommand", device="右腕", command="stop", params={})
        params = {"明るさ": 35, "文字": "右腕 50%"}
        for _ in range(2):
            self.assertEqual(await self.ok("executeCommand", device="前面表示器", command="表示を設定",
                                           params=params, sync=self.tag), params)

    async def test_atomic_validation_exclusion_and_independent_cancel(self):
        fields = dict(device="左腕", command="姿勢を変更", sync=self.tag)
        invalid = await self.ng("INVALID_PARAMS", "executeCommand", **fields,
                                params={"関節角度": {"肩": 25, "肘": 136}, "所要時間": 600})
        self.assertEqual(invalid["path"], ["関節角度", "肘"])
        self.assertFalse(self.calls)
        first = await self.ok("executeCommand", **fields, params={"関節角度": {"肩": 25, "肘": 70}, "所要時間": 600})
        second = await self.ok("executeCommand", device="右手", command="物を保持", sync=self.tag,
                               params={"把持力": 4, "硬さ": .8})
        await self.ng("BUSY", "executeCommand", device="全身", command="姿勢を再生", sync=self.tag,
                      params={"姿勢": "礼", "所要時間": 1200})
        self.assertEqual(len(self.calls), 2)
        await self.ng("UNKNOWN_ACTION", "cancelAction", device="左腕", action=second["action"])
        for _ in range(2):
            self.assertEqual((await self.ok("cancelAction", device="右手", action=second["action"]))["state"], "cancelled")
        self.assertEqual(self.ended, ["右手"])
        self.time = 10.3
        tag = (await self.ok("heartbeat"))["sync"]
        current = dict(device="左腕", action=first["action"])
        self.assertEqual((await self.ok("renewAction", sync=tag, **current))["remainingMs"], 400)
        self.time = 10.6
        self.outcome = {"実行時間": 600}
        self.assertEqual((await self.ok("getActionStatus", **current))["value"], self.outcome)
        self.assertEqual(self.ended, ["右手", "左腕"])

    async def test_stopping_right_arm_preserves_independent_hand_but_cancels_shared_pose(self):
        arm = dict(device="右腕", command="上げる", params={})
        stop = dict(device="右腕", command="停止", params={})
        await self.ok("executeCommand", **arm, sync=self.tag)
        held = await self.ok("executeCommand", device="右手", command="物を保持",
                             params={"把持力": 4, "硬さ": .8}, sync=self.tag)
        self.assertEqual(await self.ok("executeCommand", **stop), {})
        self.assertEqual(self.ended, ["右腕"])
        await self.ng("STALE_SYNC", "executeCommand", **arm, sync=self.tag)
        await self.ok("renewAction", device="右手", action=held["action"], sync=self.tag)
        await self.ok("executeCommand", device="全身", command="姿勢を再生",
                      params={"姿勢": "礼", "所要時間": 1200}, sync=(await self.ok("heartbeat"))["sync"])
        await self.ok("executeCommand", **stop)
        self.assertEqual(self.ended, ["右腕", "全身"])
        await self.ok("executeCommand", device="全身", command="全体停止", params={})
        self.assertEqual(self.ended, ["右腕", "全身", "右手"])

    async def test_stop_also_invalidates_another_resource_on_the_same_device(self):
        # 一つの機器に異なる使用箇所の命令がある。発進前は動作番号がまだない。
        commands = dict(EXAMPLES["右腕"])
        commands["別の操作"] = dict(commands["上げる"], uses=["右手首"])
        robot = Robot("試験用", {"右腕": ("ja", commands)}, translate=self.robot.translate,
                      apply=lambda *args: self.fail("停止より前の指示が実行された"),
                      stop=lambda device: None, sync=lambda seen: None,
                      timing=self.robot.timing, clock=self.robot.clock)
        self.addCleanup(robot.close)
        await robot.handle(dict(id=1, method="listDevices"))
        token = (await robot.handle(dict(id=2, method="heartbeat")))["data"]["sync"]
        stop = dict(id=4, method="executeCommand", device="右腕", command="停止", params={})

        async def translation(*args):
            robot.preempt(stop)
            return {}

        robot.translate = translation
        reply = await robot.handle(dict(id=3, method="executeCommand", device="右腕", command="別の操作",
                                        params={}, sync=token))
        self.assertEqual(reply["error"]["code"], "STALE_SYNC")
        self.assertEqual((await robot.handle(stop))["result"], "OK")

    async def test_stop_failure_does_not_skip_other_devices_or_report_success(self):
        def halt(device):
            self.ended.append(device)
            if device == "右腕":
                raise OSError("終了処理失敗")

        def apply(device, *args):
            return Operation(lambda: halt(device), lambda: None, (lambda: None) if device == "右手" else None)

        self.robot.apply = apply
        await self.ok("executeCommand", device="右腕", command="上げる", params={}, sync=self.tag)
        await self.ok("executeCommand", device="右手", command="物を保持",
                      params={"把持力": 3, "硬さ": .5}, sync=self.tag)
        await self.ng("DEVICE_FAULT", "executeCommand", device="全身", command="全体停止", params={})
        self.assertEqual(self.ended, ["右腕", "右手"])
        self.assertTrue(self.robot.closed)

    async def test_exact_expiry_and_late_renewal(self):
        start = dict(device="右手", command="物を保持", params={"把持力": 4, "硬さ": .8})
        action = (await self.ok("executeCommand", **start, sync=self.tag))["action"]
        self.time = 10.25
        await self.ng("STALE_SYNC", "renewAction", device="右手", action=action, sync=self.tag)
        tag = (await self.ok("heartbeat"))["sync"]
        self.time = 10.5
        await self.ng("ACTION_ENDED", "renewAction", device="右手", action=action, sync=tag)
        self.assertEqual((await self.ok("getActionStatus", device="右手", action=action))["state"], "expired")
        tag = (await self.ok("heartbeat"))["sync"]
        new = await self.ok("executeCommand", **start, sync=tag)
        await self.ng("UNKNOWN_ACTION", "cancelAction", device="右手", action=action)
        self.assertNotEqual(action, new["action"])
        self.time = 11.1
        self.robot.tick()
        self.assertTrue(self.robot.closed)
        self.assertEqual(self.ended, ["右手", "右手"])
        with self.assertRaises(ValueError):
            await self.call("heartbeat")

    async def test_duplicate_id_ends_session(self):
        await self.ok("executeCommand", device="右腕", command="上げる", params={}, sync=self.tag)
        with self.assertRaises(ValueError):
            await self.robot.handle(dict(id=self.number, method="heartbeat"))
        self.assertEqual(self.ended, ["右腕"])
        self.assertTrue(self.robot.closed)


class Car(Requests, unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.number, self.time = 0, 100.
        self.motor, self.sample = MockMotor(), Reading(35.5, "00100", 15)
        self.worker = Worker()
        self.addAsyncCleanup(self.worker.close)
        await self.worker.start(factory_source())
        clock = lambda: self.time
        self.session = Session(Control(self.motor, lambda: self.sample, clock), clock=clock)
        self.addCleanup(self.session.end)
        self.ident = self.session.open("pc")
        self.robot = self.session.robot = create_robot(self.session, self.ident, self.worker)
        self.listing = await self.ok("listDevices")
        self.step = dict(device="操縦部", command="操縦", params=PARAMS)
        self.tag = await self.fresh()

    async def fresh(self):
        self.session.publish(JPEG)
        num = self.session.serial
        self.session.sent_frame(self.ident, num, self.time)
        return (await self.ok("heartbeat", seen={"車載カメラ": num}))["sync"]

    async def test_lifecycle_is_explicit_and_stop_never_rearms_motion(self):
        self.assertNotIn("start", self.listing["devices"]["操縦部"])
        await self.ng("UNKNOWN_METHOD", "stop", device="車体")
        await self.ng("INVALID_REQUEST", "listDevices", includeLifecycle=1)
        devices = (await self.ok("listDevices", includeInit=True, includeLifecycle=True))["devices"]
        self.assertTrue(all(v["start"] and v["stop"] for v in devices.values()))
        self.assertTrue(devices["車体"]["init"])
        await self.ng("UNKNOWN_DEVICE", "stop", device="液晶")
        await self.ng("INVALID_REQUEST", "stop", device="車体", sync=self.tag)
        await self.ng("INVALID_REQUEST", "start", device="車体")
        action = await self.ok("executeCommand", **self.step, sync=self.tag)
        self.robot.preempt(dict(id=self.number + 1, method="stop", device="車体"))
        self.assertEqual(self.motor.motion, (0, 0))
        stopped = await self.ok("stop", device="車体")
        self.assertEqual(set(stopped["devices"]), set(devices) - {"車体"})
        self.assertEqual((await self.ok("getActionStatus", device="操縦部", action=action["action"]))["state"], "cancelled")
        self.assertFalse(self.session.fresh())
        self.session.publish(JPEG)
        self.assertIsNone(self.session.latest)
        self.assertEqual(self.session.read_sensors(), Reading())
        self.time += .2
        await self.ng("STALE_SYNC", "start", device="車体", sync=self.tag)
        await self.ng("PRECONDITION", "init", device="車体", sync=(await self.ok("heartbeat"))["sync"])
        tag = (await self.ok("heartbeat"))["sync"]
        self.assertEqual(await self.ok("start", device="車体", sync=tag), stopped)
        self.assertFalse(self.session.suspended)
        self.assertEqual(self.motor.motion, (0, 0))
        await self.ng("STALE_SYNC", "executeCommand", **self.step, sync=tag)
        await self.ng("PRECONDITION", "executeCommand", **self.step, sync=(await self.ok("heartbeat"))["sync"])
        await self.ok("executeCommand", **self.step, sync=await self.fresh())
        self.assertEqual(self.motor.motion, (1, 1))

    async def test_individual_pause_masks_only_its_reading_and_preserves_stop_lock(self):
        await self.ok("listDevices", includeLifecycle=True)
        for name, distance, lines in (("床面センサー", 35.5, "-----"), ("前方距離計", None, "00100")):
            await self.ok("stop", device=name)
            reading = self.session.read_sensors()
            self.assertEqual((reading.distance, reading.lines), (distance, lines))
            self.assertTrue(self.session.fresh())
            await self.ng("PRECONDITION", "executeCommand", **self.step, sync=await self.fresh())
            if name == "前方距離計":
                await self.ng("PRECONDITION", "executeCommand", device=name, command="角度を指定",
                              params={"角度": 15}, sync=await self.fresh())
            await self.ok("start", device=name, sync=await self.fresh())
        await self.ok("executeCommand", device="車体", command="強制停止", params={})
        await self.ok("stop", device="操縦部")
        await self.ng("STOP_LOCKED", "start", device="操縦部", sync=await self.fresh())
        self.assertTrue(self.robot.locked)
        self.session.end()
        self.session.open("other")
        self.assertFalse(self.session.suspended)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_exposed_definitions_and_sample(self):
        self.assertNotIn("液晶", self.listing["devices"])
        self.assertIn("車載カメラ", self.listing["devices"])
        for device, info in self.listing["devices"].items():
            for cmd in info["commands"]:
                self.assertEqual(await self.ok("describeCommand", device=device, command=cmd), COMMANDS[device][cmd])
        sample = await self.ok("executeCommand", device="車体", command="状態を取得", params={})
        self.assertEqual((sample["距離"], sample["経過時間"], sample["ライン"]), (35.5, 15, [0, 0, 1, 0, 0]))
        self.sample = Reading(None, "0--01")
        value = await self.ok("executeCommand", device="床面センサー", command="ラインを取得", params={})
        self.assertEqual(value["ライン"], [0, None, None, 0, 1])
        await self.ok("executeCommand", **self.step, sync=self.tag)
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        await self.ok("executeCommand", device="操縦部", command="停止", params={})
        await self.ng("INVALID_REQUEST", "heartbeat", seen={"別のカメラ": 1})

    async def test_six_presets_share_one_action_and_stop_at_requested_deadline(self):
        self.sample = Reading(35.5, "00000", 15)
        expected = {"前進": (1, 1), "後退": (-1, -1), "左折": (0, 1),
                    "右折": (1, 0), "左回転": (-1, 1), "右回転": (1, -1)}
        for command, wheels in expected.items():
            with self.subTest(command=command):
                tag = await self.fresh()
                params = dict(左輪推力=wheels[0] * .5, 右輪推力=wheels[1] * .5, 操縦秒数=.5)
                start = await self.ok("executeCommand", **dict(self.step, params=params), sync=tag)
                self.assertEqual(start["remainingMs"], 500)
                self.assertEqual((self.motor.motion, self.motor.pwm_percent), (wheels, 50))
                pair = dict(device="操縦部", action=start["action"])
                await self.ng("BUSY", "executeCommand", **self.step, sync=tag)
                self.time += .499
                self.session.tick()
                self.assertEqual(self.motor.motion, wheels)
                self.time += .001
                self.session.tick()
                self.assertEqual(self.motor.motion, (0, 0))
                self.assertEqual((await self.ok("getActionStatus", **pair))["state"], "completed")
                if wheels[0] != wheels[1]:
                    pan = self.session.control.sonar
                    await self.fresh()
                    self.assertEqual(pan.angle, -30 if wheels[0] < wheels[1] else 30)
                    for _ in range(5):
                        self.time += .5
                        await self.fresh()
                    self.assertEqual(pan.angle, 0)
                self.time += .16

    async def test_wifi_follow_angle_renew_retarget_and_return_from_last_stop(self):
        self.sample = Reading(80., "00000", 12)
        pan = self.session.control.sonar

        async def drive(left, right):
            params = dict(左輪推力=left, 右輪推力=right, 操縦秒数=1.5)
            return await self.ok("executeCommand", **dict(self.step, params=params), sync=await self.fresh())

        async def status(after):
            self.time += after
            await self.fresh()
            return await self.ok("executeCommand", device="車体", command="状態を取得", params={})

        job = await drive(.20, .75)
        data = await status(.12)
        self.assertTrue(data["操縦連動"] and data["角度変更中"])
        self.assertEqual((data["距離"], data["角度"], data["経過時間"]), (80., None, 12))
        self.assertEqual((await status(.35))["角度"], -22)
        await self.ok("renewAction", device="操縦部", action=job["action"], sync=await self.fresh())
        self.assertIsNone(pan.return_at)
        stop = dict(device="操縦部", command="停止", params={})
        await self.ok("executeCommand", **stop)
        self.assertEqual(self.motor.motion, (0, 0))
        await status(.18)
        await drive(.45, .25)
        self.assertEqual(pan.target, 13)
        self.assertLessEqual(self.motor.pwm_percent, 15)
        await status(.12)
        await self.ok("executeCommand", **stop)
        stopped = self.time
        for _ in range(3):
            self.assertEqual((await status(.5))["角度"], 13)
        await self.ok("executeCommand", **stop)
        self.assertEqual((await status(.499))["角度"], 13)
        self.assertAlmostEqual(pan.return_at, stopped + 2)
        self.assertTrue((await status(.002))["角度変更中"])
        self.assertEqual(pan.target, 0)
        final = await status(.46)
        self.assertEqual((final["角度"], final["操縦連動"], final["方向"]), (0, False, "停止"))

    async def test_curve_limit_renewal_and_status(self):
        self.session.policy = dict(pwm=20, block="", note="")
        self.sample = Reading(35.5, "00000", 15)
        # アプリ上限20により各輪は最大10。正面復帰前も微速上限15まで引き上げない。
        for left, right, label, outputs in ((.5, .45, "右折", (10, 9)), (.2, .5, "左折", (4, 10)),
                                            (.5, .5, "前進", (10, 10))):
            params = dict(左輪推力=left, 右輪推力=right, 操縦秒数=.4)
            result = await self.ok("executeCommand", **dict(self.step, params=params), sync=await self.fresh())
            self.time += .25
            updated = await self.ok("renewAction", device="操縦部", action=result["action"], sync=await self.fresh())
            self.assertEqual(updated["remainingMs"], 400)
            self.time += .30
            for device, command in (("車体", "状態を取得"), ("操縦部", "操縦状態を取得")):
                state = await self.ok("executeCommand", device=device, command=command, params={})
                self.assertEqual((state["方向"], state["左輪出力率"], state["右輪出力率"]), (label, *outputs))
            self.time += .11
            self.session.tick()
            self.assertEqual(self.motor.motion, (0, 0))
            await self.ok("executeCommand", device="操縦部", command="停止", params={})
            self.time += .16

    async def test_forward_block_applies_to_curves_before_and_during_motion(self):
        self.session.policy = dict(pwm=100, block="F", note="")
        step = dict(self.step, params=dict(PARAMS, 右輪推力=.49))
        await self.ng("PRECONDITION", "executeCommand", **step, sync=self.tag)
        await self.ok("executeCommand", device="操縦部", command="停止", params={})
        self.session.policy["block"] = ""
        await self.ok("executeCommand", **step, sync=await self.fresh())
        self.session.policy["block"] = "F"
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.session.blocked, "車体アプリの停止条件")

    async def test_device_stop_is_immediate_without_heartbeat_or_action_number(self):
        pair = dict(device="操縦部", command="停止", params={})
        await self.ng("INVALID_PARAMS", "executeCommand", device="操縦部", command="停止", params={"強制":True})
        await self.ng("INVALID_REQUEST", "executeCommand", **pair, sync=self.tag)
        await self.ng("UNKNOWN_COMMAND", "executeCommand", device="車体", command="停止", params={})
        await self.ng("UNKNOWN_COMMAND", "executeCommand", device="操縦部", command="全体停止", params={})
        start = await self.ok("executeCommand", **self.step, sync=self.tag)
        self.assertEqual(self.motor.motion, (1, 1))
        self.time += .01
        request = dict(id=self.number + 1, method="executeCommand", **pair)
        self.robot.preempt(request)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(await self.ok("executeCommand", **pair), {})
        self.assertEqual(await self.ok("executeCommand", **pair), {})
        current = dict(device="操縦部", action=start["action"])
        self.assertEqual((await self.ok("getActionStatus", **current))["state"], "cancelled")
        await self.ng("ACTION_ENDED", "renewAction", **current, sync=self.tag)
        await self.ng("STALE_SYNC", "executeCommand", **self.step, sync=self.tag)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_forced_stop_latches_even_after_new_sync_and_normal_stop(self):
        start = await self.ok("executeCommand", device="操縦部", command="操縦", sync=self.tag,
                              params=dict(左輪推力=-.5, 右輪推力=-.5, 操縦秒数=.5))
        self.assertEqual(self.motor.motion, (-1, -1))
        for device, command in (("車体", "強制停止"), ("操縦部", "停止"), ("車体", "全体停止")):
            self.assertEqual(await self.ok("executeCommand", device=device, command=command, params={}), {})
            self.assertEqual(self.motor.motion, (0, 0))
            self.time += .2
            fresh = await self.fresh()
            await self.ng("STOP_LOCKED", "executeCommand", **self.step, sync=fresh)
            await self.ng("STOP_LOCKED", "renewAction", device="操縦部", action=start["action"], sync=fresh)
            sample = await self.ok("executeCommand", device="車体", command="状態を取得", params={})
            self.assertEqual((sample["方向"], sample["強制停止中"]), ("停止", True))
        self.session.end()
        self.ident = self.session.open("pc")
        self.robot = self.session.robot = create_robot(self.session, self.ident, self.worker)
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        await self.ok("listDevices")
        self.assertEqual(self.motor.motion, (0, 0))
        await self.ng("STALE_SYNC", "executeCommand", **self.step, sync=fresh)
        await self.ok("executeCommand", **self.step, sync=await self.fresh())
        self.assertEqual(self.motor.motion, (1, 1))

    async def test_two_minutes_on_then_lost_off_stops_at_last_on_plus_1950_ms(self):
        def request():
            return dict(device="操縦部", command="操縦", params=dict(左輪推力=25/100, 右輪推力=25/100, 操縦秒数=1.95))

        receipt = await self.ok("executeCommand", **request(), sync=self.tag)
        action = dict(device="操縦部", action=receipt["action"])
        for tick in range(1, 1201):
            self.time = 100 + tick / 10
            self.session.tick()
            tag = await self.fresh()
            if tick % 10 == 0:
                current = await self.ok("renewAction", **action, sync=tag)
                self.assertEqual(current, receipt)
            self.assertEqual(self.motor.motion, (1, 1))
        # オフを落とし、接続とカメラだけを生かす。
        for delta in (.3, .6, .9, 1.2, 1.5, 1.8, 1.949):
            self.time = 220 + delta
            await self.fresh()
            self.assertEqual(self.motor.motion, (1, 1))
        self.time = 220 + 1.95
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual((await self.ok("getActionStatus", **action))["state"], "expired")
        await self.ng("ACTION_ENDED", "renewAction", **action, sync=await self.fresh())
        self.time += .2
        await self.ng("PRECONDITION", "executeCommand", **request(), sync=await self.fresh())
        self.assertEqual(self.motor.motion, (0, 0))
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        await self.ok("executeCommand", **request(), sync=await self.fresh())
        self.assertEqual(self.motor.motion, (1, 1))
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_limits_and_stop_invalidate_old_decision(self):
        for params in (dict(PARAMS, 操縦秒数="0.5"), dict(PARAMS, 操縦秒数=.099),
                       dict(PARAMS, 操縦秒数=1.951), dict(PARAMS, 左輪推力=True),
                       dict(PARAMS, 左輪推力=0, 右輪推力=0), dict(PARAMS, 右輪推力=-1.01),
                       dict(PARAMS, 左輪推力=1.1), dict(PARAMS, 反復回数=2), dict(PARAMS, autoStopMs=60000),
                       dict(PARAMS, 自動停止秒数=20), {"操縦秒数": .5}):
            await self.ng("INVALID_PARAMS", "executeCommand", **dict(self.step, params=params), sync=self.tag)
            self.assertEqual(self.motor.motion, (0, 0))
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        await self.ng("STALE_SYNC", "executeCommand", **self.step, sync=self.tag)
        self.sample = Reading(35.5, "00000", 15)
        self.session.policy = {"pwm": 20, "block": "", "note": ""}
        await self.ok("executeCommand", **dict(self.step, params={"操縦秒数": 1.95, "左輪推力": 1, "右輪推力": 1}), sync=await self.fresh())
        self.assertEqual(self.motor.pwm_percent, 20)
        self.sample = Reading(None, "00000")
        self.session.tick()
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        self.sample = Reading(None, "00-00")
        self.session.tick()
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        self.assertEqual(self.session.blocked, "")

    async def test_line_gaps_slow_without_stopping_or_accelerating_on_recovery(self):
        step = dict(self.step, params={"操縦秒数": 1.95, "左輪推力": .4, "右輪推力": .8})
        for lines in ("00-00", "-----", "00001", "11111"):
            self.sample = Reading(70, lines, 10)
            await self.ok("executeCommand", **self.step, sync=await self.fresh())
            self.assertEqual(self.session.control.wheel_outputs, (15, 15))
            self.assertEqual(self.session.blocked, "")
            await self.ok("executeCommand", device="車体", command="全体停止", params={})
            self.time += .2
        self.sample = Reading(70, "00000", 10)
        await self.ok("executeCommand", **step, sync=await self.fresh())
        self.assertEqual(self.session.control.wheel_outputs, (40, 80))
        for lines in ("0-000", "-----", "00000"):
            self.sample = Reading(70, lines, 10)
            self.session.tick()
            self.assertEqual(self.session.control.wheel_outputs, (7.5, 15))
            self.assertEqual(self.session.blocked, "")
        self.sample = Reading(70, "000?", 10)
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertIn("形式", self.session.blocked)

    async def test_reverse_with_obstacle_in_front_and_new_observation_required(self):
        # 前方 2 cm 以内でも指令は微速上限。ラインと独立に確認する。
        self.sample = Reading(1, "00000")
        await self.ok("executeCommand", **self.step, sync=self.tag)
        self.assertEqual(self.session.control.wheel_outputs, (15, 15))
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        self.assertEqual(self.motor.motion, (0, 0))
        self.time += .2
        # 車体アプリで前進を禁止した場合には微速でも前進させない。
        self.session.policy = {"pwm": 100, "block": "F", "note": ""}
        self.tag = await self.fresh()
        await self.ng("PRECONDITION", "executeCommand", **self.step, sync=self.tag)
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        reverse = dict(self.step, params=dict(PARAMS, 左輪推力=-.5, 右輪推力=-.5))
        await self.ok("executeCommand", **reverse, sync=await self.fresh())
        self.assertEqual(self.motor.motion, (-1, -1))
        self.assertEqual(self.session.control.wheel_outputs, (-15, -15))
        await self.ok("executeCommand", device="車体", command="全体停止", params={})
        # 停止直後の休止期間と、カメラ再開後の表示確認を別々に検証する。
        await self.ng("PRECONDITION", "executeCommand", **reverse, sync=await self.fresh())
        self.time += .2
        await self.ok("listDevices", includeLifecycle=True)
        await self.ok("stop", device="車載カメラ")
        await self.ok("start", device="車載カメラ", sync=(await self.ok("heartbeat"))["sync"])
        await self.ng("PRECONDITION", "executeCommand", **reverse, sync=(await self.ok("heartbeat"))["sync"])
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_translation_cannot_redirect_extend_or_increase_power(self):
        from direct_methods import check_plan
        correct = dict(PARAMS, 出力上限=100)
        for bad in (dict(左輪推力=-1), dict(右輪推力=True), dict(出力上限=101), dict(操縦秒数=1), dict(出力上限=True), dict(other=0)):
            with self.assertRaises(ValueError):
                check_plan("操縦部", "操縦", PARAMS, dict(correct, **bad))

    async def test_deferred_translation_invalidated_on_stop_or_close(self):
        queue, reader = asyncio.Queue(16), asyncio.StreamReader()
        task = asyncio.create_task(receive_requests(reader, queue, self.session, self.ident, self.robot))
        original = self.robot.translate

        async def delayed(*args):
            plan = await original(*args)
            reader.feed_data(encode(dict(id=4, method="executeCommand", device="操縦部", command="停止", params={})))
            self.assertEqual((await queue.get())["command"], "停止")
            return plan

        self.robot.translate = delayed
        await self.ng("STALE_SYNC", "executeCommand", **self.step, sync=self.tag)
        self.assertEqual(self.motor.motion, (0, 0))
        reader.feed_eof()
        await task
        self.assertTrue(self.robot.closed)

    async def test_reply_late_after_sync_expiry(self):
        async def delayed(*args):
            self.time += .46
            return dict(PARAMS, 出力上限=100)
        self.robot.translate = delayed
        await self.ng("STALE_SYNC", "executeCommand", **self.step, sync=self.tag)
        self.assertEqual(self.motor.motion, (0, 0))
