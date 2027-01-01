"""単独の操縦方針と、署名転送から車内ループバックまでを模擬車体で確認する。"""
import struct
import unittest
from unittest.mock import patch

from test_modules import CALIBRATED, ModuleConnection, Fixture, FRONT
from test_program import DIRECT
from piecar_control import Reading
from direct_pilot import NAME, INPUT, DESTINATIONS
from piecar_devices import remote_defaults
from robo_protocol import Fault

SOURCE = (DIRECT / "raspi/自律操縦/顔追従.py").read_bytes().replace(b"\r\n", b"\n")
CENTER = dict(x=.4, y=.3, w=.2, h=.32)
LEFT, RIGHT = dict(CENTER, x=.08), dict(CENTER, x=.72)


def drive(left, right, seconds):
    return dict(device="操縦部", command="操縦", params=dict(左輪推力=left, 右輪推力=right, 操縦秒数=seconds))


def point(angle):
    return dict(device=FRONT, command="角度を指定", params={"角度": angle})


class Policy(unittest.TestCase):
    def reset(self):
        local = {}
        exec(compile(SOURCE, "顔追従.py", "exec"), local)
        self.policy = local["操縦を開始"]()
        self.time = 0

    setUp = reset

    def step(self, face=CENTER, sign="なし", distance=110, angle=0, moving=False, lines=None, ms=200, power=.30,
             follow=True, gestures=True):
        self.time += ms
        board = {"前方距離計": dict(距離=distance, 角度=angle, 角度変更中=moving, 近接=False, 経過時間=10),
                 "操縦部": {"方向": "停止"}, "床面センサー": {"ライン": lines or [0] * 5},
                 "車載カメラ": dict(顔=face, 顔追従=follow, ジェスチャー操作=gestures, 指差し=sign, 映像番号=self.time)}
        return self.policy(dict(掲示板=board, 時刻ms=self.time, 推力上限=power))["要求"]

    def test_faces_need_two_matching_frames_and_keep_target_distance(self):
        for box, distance, expected in ((LEFT, 120, drive(-.3, .3, .1)), (RIGHT, 55, drive(.3, -.3, .1)),
                                        (CENTER, 91, drive(.3, .3, .16)), (CENTER, 72, drive(.3, .3, .1)),
                                        (CENTER, 60, None), (CENTER, 40, None)):
            self.reset()
            self.assertIsNone(self.step(box, distance=distance))
            self.assertEqual(self.step(box, distance=distance), expected)
            self.assertIsNone(self.step(box, distance=distance))
        self.assertIsNone(self.step(LEFT))
        self.assertEqual(self.step(LEFT, power=.24), drive(-.24, .24, .1))

    def test_search_then_patrol_and_reacquire(self):
        self.step(RIGHT)
        self.assertIsNone(self.step(None))
        self.assertIsNone(self.step(None, ms=600))
        sweep = [self.step(None, ms=700) for _ in range(8)]
        self.assertEqual(sweep, [drive(.3*d, -.3*d, .12) for d in (1, 1, -1, -1, -1, -1, 1, 1)])
        self.assertEqual(self.step(None, ms=700), drive(.3, .3, .12))
        self.assertEqual(self.step(None, distance=50, ms=700), drive(.3, -.3, .13))
        self.assertIsNone(self.step(CENTER, ms=700))
        self.assertEqual(self.step(CENTER, ms=700), drive(.3, .3, .16))
        self.assertIsNone(self.step(None, ms=700))

    def test_held_or_unknown_gesture_never_repeats(self):
        for sign, result in (("上", drive(-.15, -.15, .1)), ("下", drive(.15, .15, .1)),
                             ("左", point(-15)), ("右", point(15))):
            self.reset()
            self.assertEqual([self.step(sign=sign) for _ in range(3)], [None, None, result])
            for _ in range(12):
                self.assertIsNone(self.step(sign=sign))
            for _ in range(10):
                self.assertIsNone(self.step(sign="未取得"))
            for _ in range(4):
                self.assertIsNone(self.step(sign=sign))
            for _ in range(3):
                self.assertIsNone(self.step(sign="なし", distance=60))
            self.assertEqual([self.step(sign=sign) for _ in range(3)], [None, None, result])
        self.reset()
        for _ in range(10):
            self.assertIsNone(self.step(sign="下", distance=50))

    def test_follow_and_gesture_are_independent(self):
        for face in (RIGHT, CENTER, None):
            for _ in range(16):
                self.assertIsNone(self.step(face, ms=800, follow=False))
        self.assertEqual([self.step(sign="左", follow=False) for _ in range(3)], [None, None, point(-15)])
        self.reset()
        for _ in range(12):
            self.assertIsNone(self.step(RIGHT, sign="下", follow=False, gestures=False))
        self.assertEqual([self.step(RIGHT, sign="左", gestures=False) for _ in range(2)], [None, drive(.3,-.3,.1)])

    def test_sonar_recenters_and_requires_fresh_measurement(self):
        self.assertEqual(self.step(angle=30), point(0))
        self.assertIsNone(self.step(angle=None, moving=True))
        self.assertIsNone(self.step(distance=None))
        self.assertIsNone(self.step())
        self.assertIsNone(self.step())
        self.assertIsNone(self.step(angle=-15))
        self.assertIsNone(self.step(angle=-15, ms=1999))
        self.assertEqual(self.step(angle=-15, ms=1), point(0))
        self.assertIsNone(self.step(lines=[1,0,0,0,0]))


class Onboard(ModuleConnection, Fixture, unittest.IsolatedAsyncioTestCase):
    pilot_slot = True

    async def asyncSetUp(self):
        await super().asyncSetUp()
        self.sample = Reading(102.9, "00000", 10, 6000)
        self.pilot = self.devices.pilot
        self.sonar = self.session.control.sonar
        page = await self.ok("listDevices", includeModules=True, includeLifecycle=True)
        self.assertTrue(all(page["devices"][NAME][k] for k in ("module", "start", "stop")))
        await self.settings()
        await self.frame()

    async def settings(self, follow=True, gestures=True, **overrides):
        values = dict(remote_defaults(), 自律操縦=True, 顔追従=follow, ジェスチャー操作=gestures)
        return await self.ok("executeCommand", device="車体", command="リモコン設定を反映",
                             params={**values, **overrides}, sync=await self.sync())

    async def frame(self, face=CENTER, *, advance=.0, age=0, count=None):
        self.now += advance
        s = self.session
        s.publish(b"\xff\xd8xx\xff\xd9")
        number = s.serial
        captured = self.now - age
        s.sent_frame(s.id, number, captured)
        box = [int(face[k]*10000) for k in ("x", "y", "w", "h")] if face else [0]*4
        state = int(bool(face)) if count is None else count
        serial = s.faces.serial
        if not s.faces.settings["画像認識"]:
            state, box = 4, [0]*4
        self.pilot.remember(number, captured, struct.pack(">I6H", serial, state, *box, int(age*1000)))
        # 模擬車体でも、送信済み画像の表示確認が必要。
        return (await self.ok("heartbeat", seen={"車載カメラ": number}))["sync"]

    async def on(self, source=SOURCE, version=1):
        job = await self.stage(source, device=NAME, version=version)
        self.assertFalse(self.pilot.running)
        result = await self.commit(job)
        self.assertEqual(result["state"], "updated")
        self.assertTrue(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))
        return result

    async def notify(self, sync, sign="なし"):
        params = dict(映像番号=self.session.shown, 指差し=sign, 推力上限=.30)
        await self.ok("executeCommand", device=NAME, command=INPUT, params=params, sync=sync)
        await self.pilot.advance(sync)
        return self.pilot.status()

    async def observe(self, sign="なし", face=CENTER, advance=.2):
        return await self.notify(await self.frame(face, advance=advance), sign)

    async def test_unchecked_options_never_move_or_reuse_an_old_gesture(self):
        await self.settings(False, False)
        await self.frame()
        await self.on()
        for _ in range(5):
            await self.notify(await self.frame(), "下")
            self.assertEqual(self.motor.motion, (0, 0))
        await self.settings(False, True)
        for _ in range(2):
            await self.notify(await self.frame(), "下")
            self.assertEqual(self.motor.motion, (0, 0))
        await self.settings(False, False)
        await self.notify(await self.frame(), "下")
        await self.settings(False, True)
        for _ in range(2):
            await self.notify(await self.frame(), "下")
            self.assertEqual(self.motor.motion, (0, 0))
        await self.notify(await self.frame(), "下")
        self.assertEqual(self.motor.motion, (1, 1))

    async def test_install_start_stop_remove_no_automatic_restart(self):
        await self.reject("PRECONDITION", "start", device=NAME, sync=await self.sync())
        await self.on()
        self.assertFalse(self.pilot.path.exists())
        await self.observe()
        await self.observe()
        self.assertEqual(self.motor.motion, (1, 1))
        self.assertEqual(self.session.control.thrust, (.3, .3))
        self.assertEqual(self.session.control.duration, .16)
        action = self.robot._actions["操縦部"]
        await self.reject("NOT_RENEWABLE", "renewAction", device="操縦部", action=action.ident, sync=await self.sync())
        await self.ok("stop", device=NAME)
        self.assertFalse(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.pilot.version, 1)
        await self.ok("start", device="車体", sync=await self.sync())
        self.assertFalse(self.pilot.running)
        await self.settings()
        await self.frame()
        await self.ok("start", device=NAME, sync=await self.sync())
        self.assertTrue(self.pilot.running)
        await self.observe()
        self.assertEqual(self.motor.motion, (0, 0))
        await self.ok("stop", device=NAME)
        result = await self.commit(await self.remove(NAME))
        self.assertEqual((result["state"], self.pilot.version), ("removed", 0))
        self.assertIsNone(self.pilot.worker)
        self.assertFalse(self.pilot.path.exists())
        await self.reject("PRECONDITION", "start", device=NAME, sync=await self.sync())
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_swap_pilot_preserves_calibrated_sonar_and_private_board(self):
        # 別の方針は公開値だけで動き、渡されたコピーを変更しても他の利用者には波及しない。
        await self.commit(await self.stage(CALIBRATED))
        sensor = self.devices.targets[FRONT]
        driver = sensor.worker
        self.assertIsNotNone(driver)
        await self.on()
        await self.observe()
        await self.ok("stop", device=NAME)
        reader = """
def 操縦を開始():
    def 読み取り(観測):
        板 = 観測["掲示板"]
        距離 = 板["前方距離計"]["距離"]
        板["前方距離計"]["距離"] = 0
        板["床面センサー"]["ライン"][0] = 1
        return {"表示": str(距離), "要求": None}
    return 読み取り
""".encode()
        self.assertFalse(self.session.faces.settings["画像認識"])
        await self.settings()
        await self.frame()
        await self.on(reader, version=2)
        for _ in range(3):
            response = await self.observe()
            self.assertTrue(response["稼働"])
            self.assertAlmostEqual(float(response["表示"]), 99)
            board = self.devices.board.read()["掲示板"]
            self.assertAlmostEqual(board[FRONT]["距離"], 99)
            self.assertEqual(board["床面センサー"]["ライン"], [0] * 5)
            self.assertNotIn("車載カメラ", board)
            self.assertEqual(self.motor.motion, (0, 0))
            self.assertFalse(self.sonar.moving)
        await self.ok("stop", device=NAME)
        await self.commit(await self.remove(NAME))
        self.assertIs(sensor.worker, driver)
        self.assertEqual(sensor.version, 1)
        self.assertAlmostEqual((await self.car())["距離"], 99)
        self.assertEqual(self.pilot.version, 0)

    async def test_disconnect_drops_catalog_and_rejects_previous_session_signature(self):
        old = self.sign_module(SOURCE, NAME)
        await self.on()
        await self.observe()
        await self.observe()
        self.session.end()
        self.assertEqual(self.motor.motion, (0, 0))
        await self.devices.close()
        await self.connect()
        self.pilot = self.devices.pilot
        self.assertFalse(self.pilot.running)
        self.assertEqual(self.pilot.version, 0)
        await self.ok("listDevices", includeModules=True)
        await self.reject("MODULE_CONFLICT", "beginModuleUpdate", device=NAME, sync=await self.sync(), info=old)

    async def test_loopback_moves_only_selected_servo_and_observes_settlement(self):
        await self.on()
        for _ in range(3):
            await self.observe(sign="左")
        self.assertEqual(self.sonar.target, -15)
        self.assertEqual(self.motor.motion, (0, 0))
        await self.observe(advance=.5)
        self.assertEqual(self.sonar.angle, -15)
        for _ in range(4):
            await self.observe(advance=.45)
            self.assertEqual(self.motor.motion, (0, 0))
        await self.observe(advance=.3)
        self.assertEqual(self.sonar.target, 0)
        await self.observe(advance=.48)
        self.assertEqual(self.sonar.angle, 0)
        self.assertTrue(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))
        await self.observe()
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_centralize_on_start_then_reverse_only_once_on_confirmed_up(self):
        self.sonar.angle = 30
        await self.on()
        await self.observe()
        self.assertEqual(self.sonar.target, 0)
        await self.observe(advance=.48)
        for _ in range(3):
            await self.observe(sign="上")
        self.assertEqual(self.motor.motion, (-1, -1))
        self.assertEqual(self.session.control.thrust, (-.15, -.15))
        self.assertEqual(self.session.control.duration, .1)
        for _ in range(6):
            await self.observe(sign="上", advance=.4)
            self.assertEqual(self.motor.motion, (0, 0))

    async def test_missing_video_duplicate_frames_and_heartbeats_cannot_move(self):
        await self.on()
        for _ in range(4):
            await self.notify(await self.sync())
        self.assertEqual(self.motor.motion, (0, 0))
        await self.frame(advance=.3)
        await self.frame(advance=.3)
        self.assertEqual(self.motor.motion, (0, 0))
        sync = await self.frame(advance=.1, age=.66)
        await self.reject("PRECONDITION", "executeCommand", device=NAME, command=INPUT, sync=sync,
                          params=dict(映像番号=self.session.shown, 指差し="なし", 推力上限=.30))
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_stop_preempts_delayed_module_and_late_servo_translation(self):
        await self.on()
        await self.observe()
        old = self.pilot.worker.exchange
        async def interrupt(request):
            reply = await old(request)
            self.robot.preempt(dict(id=1000, method="stop", device=NAME))
            return reply
        with patch.object(self.pilot.worker, "exchange", interrupt):
            await self.observe()
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(self.pilot.running)
        await self.settings()
        await self.frame()
        await self.ok("start", device=NAME, sync=await self.sync())
        before = self.worker.translate
        async def stop_during_translation(device, command, params, sample):
            reply = await before(device, command, params, sample)
            if command == "角度を指定":
                self.robot.preempt(dict(id=1001, method="executeCommand", device="車体", command="全体停止", params={}))
            return reply
        with patch.object(self.worker, "translate", stop_during_translation):
            for _ in range(3):
                await self.observe(sign="右")
        self.assertFalse(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(self.sonar.moving)

    async def test_actions_are_local_scoped_and_blocked_with_no_line_clearance(self):
        await self.on()
        await self.reject("UNKNOWN_METHOD", "loopback", **point(15), sync=await self.sync())
        for request in (dict(point(15), sync=123), dict(point(15), method="init"),
                        dict(point(15), device=NAME), dict(point(15), command="停止"), point(50)):
            with self.assertRaises(Fault):
                await self.robot.loopback(request, allowed=DESTINATIONS, sync=await self.sync(), guard=lambda: None)
        await self.reject("PRECONDITION", "executeCommand", **drive(.3, .3, .1), sync=await self.sync())
        await self.observe(face=RIGHT)
        await self.observe(face=RIGHT)
        self.assertEqual(self.motor.motion, (1, -1))
        self.sample = Reading(102.9, "00001", 1, 6000)
        self.session.tick()
        self.assertTrue(self.pilot.running)
        self.assertEqual(self.session.control.wheel_outputs, (15, -15))
        self.sample = Reading(102.9, "00-00", 1, 6000)
        self.session.tick()
        self.assertTrue(self.pilot.running)
        self.assertEqual(self.session.control.wheel_outputs, (15, -15))
        self.sample = Reading(102.9, "00?00", 1, 6000)
        self.session.tick()
        self.assertFalse(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_gesture_cancels_forward_before_confirmed_step_without_disarming(self):
        await self.on()
        await self.observe()
        await self.observe()
        self.assertEqual(self.motor.motion, (1, 1))
        await self.observe(sign="上", advance=.04)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertTrue(self.pilot.running)
        for _ in range(3):
            await self.observe(sign="上", advance=.24)
        self.assertEqual(self.motor.motion, (-1, -1))
        await self.observe(sign="上", advance=.04)
        self.assertEqual(self.motor.motion, (-1, -1))
        self.sample = Reading(None, "00000")
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(self.pilot.running)

    async def test_lost_or_multiple_faces_interrupt_the_running_command(self):
        await self.on()
        await self.observe()
        await self.observe()
        self.assertEqual(self.motor.motion, (1, 1))
        await self.frame(None, advance=.04)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertTrue(self.pilot.running)
        await self.frame(advance=.1, count=2)
        self.assertFalse(self.pilot.running)

    async def test_emergency_while_loading_model_clears_detection_before_start(self):
        self.assertFalse(self.pilot.running)
        self.assertTrue(self.session.faces.settings["画像認識"])
        serial = self.session.faces.serial
        self.robot.preempt(dict(id=1001, method="executeCommand", device="車体", command="強制停止", params={}))
        self.assertTrue(self.robot.locked)
        self.assertFalse(self.session.faces.settings["自律操縦"])
        self.assertFalse(self.session.faces.settings["画像認識"])
        self.assertGreater(self.session.faces.serial, serial)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_settings_update_board_without_driving_or_reusing_sensor_data(self):
        first = await self.settings()
        self.assertTrue(first["画像認識"])
        sample = await self.devices.collect()
        self.assertEqual(sample["掲示板"]["リモコン"], first)
        self.assertEqual(first, await self.settings())
        self.assertIsNotNone(self.devices.board.read())
        stopped = await self.settings(False, False, 音声解析="AI自律", 反復継続=True, PC再生=True, 前進速度="中速")
        self.assertFalse(stopped["画像認識"])
        self.assertIsNone(self.devices.board.read())
        self.assertEqual(self.devices.board.read_values("リモコン"), stopped)
        public = (await self.devices.collect())["掲示板"]["リモコン"]
        public["顔追従"] = True
        self.now += .26
        self.assertIsNone(self.devices.board.read())
        self.assertEqual(self.devices.board.read_values("リモコン"), stopped)
        self.assertEqual(self.motor.motion, (0, 0))
        wrong = dict(remote_defaults(), 顔追従=True, 音声解析="AI自律")
        await self.reject("INVALID_PARAMS", "executeCommand", device="車体", command="リモコン設定を反映",
                          params=wrong, sync=await self.sync())
        self.assertEqual(self.session.faces.settings, stopped)
        self.assertFalse(self.pilot.running)

    async def test_consecutive_settings_changes_refresh_the_monitor_without_disconnect(self):
        # 監視中に設定を相次いで変える。更新前の値と途中の値をどちらも公開しない。
        one = self.devices.one
        speeds = iter(["中速", "高速"])

        async def change_during_read(name, cmd, params, sample):
            reply = await one(name, cmd, params, sample)
            if name == "操縦部" and (speed := next(speeds, None)):
                await self.settings(前進速度=speed)
                self.assertIsNone(self.devices.board.read())
            return reply

        with patch.object(self.devices, "one", change_during_read):
            frame, _ = await self.devices.sample()
        self.assertEqual(frame["掲示板"]["リモコン"]["前進速度"], "高速")
        self.assertEqual(self.devices.board.read()["更新番号"], frame["更新番号"])
        self.assertTrue(self.session.id)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_settings_churn_cannot_extend_the_observation_deadline(self):
        one = self.devices.one
        reads = 0

        async def invalidate_each_read(name, cmd, params, sample):
            nonlocal reads
            reply = await one(name, cmd, params, sample)
            if name == "操縦部":
                reads += 1
                self.assertLessEqual(reads, 3)
                self.now += .1
                self.devices.board.clear()
            return reply

        with patch.object(self.devices, "one", invalidate_each_read):
            with self.assertRaisesRegex(RuntimeError, "stale device samples"):
                await self.devices.sample()
        self.assertEqual(reads, 3)
        self.assertIsNone(self.devices.board.read())
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_no_input_timeout_stops_even_if_display_is_acknowledged(self):
        await self.on()
        for _ in range(4):
            await self.frame(advance=.3)
        self.assertFalse(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))

    async def test_trial_rejects_hardware_or_unapproved_destination_and_unbounded_power(self):
        for command in (dict(point(15), device="液晶"), drive(.31, .3, .1), drive(.2, .2, .17), drive(-.16, -.16, .1), point(31),
                        dict(point(0), params=dict(角度=0, device="操縦部"))):
            bad = ('def 操縦を開始():\n    return lambda x: {"表示":"検査", "要求":'+repr(command)+'}\n').encode()
            await self.stage(bad, device=NAME, expected="failed")
        self.assertEqual((self.pilot.version, self.motor.motion), (0,(0, 0)))
        self.assertFalse(self.sonar.moving)

    async def test_untrusted_policy_cannot_back_up_or_use_stale_observations(self):
        bad = ('def 操縦を開始():\n    return lambda x: {"表示":"検査", "要求":'+repr(drive(-.05,-.05,.1))+'}\n').encode()
        await self.on(bad)
        await self.observe()
        self.assertFalse(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(self.session.faces.settings["画像認識"])
        await self.settings()
        await self.frame()
        await self.on(version=2)
        await self.observe()
        old = self.pilot.worker.exchange
        async def late(request):
            self.now += .28
            return await old(request)
        with patch.object(self.pilot.worker, "exchange", late):
            await self.observe()
        self.assertFalse(self.pilot.running)
        self.assertEqual(self.motor.motion, (0, 0))
