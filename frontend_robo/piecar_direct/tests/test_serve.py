import asyncio
import json
from pathlib import Path
import ssl
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "raspi"))
from serve import LEASE, Session, handler, bound_address
from piecar_control import Control, HOLD_SECONDS, MockMotor, Reading
from robo_protocol import MAX_LINE, PROTOCOL, VERSION

WIRE = dict(protocol=PROTOCOL, version=VERSION)

JPEG = b"\xff\xd8fake\xff\xd9"
TOKEN = "a" * 43


class TestSession(unittest.TestCase):
    def setUp(self):
        self.now = 100
        self.motor = MockMotor()
        self.distance = 15
        clock = lambda: self.now
        self.lines = "01010"
        self.session = Session(Control(self.motor, lambda: Reading(self.distance, self.lines), clock), clock=clock)

    def fresh(self, ident):
        self.session.publish(JPEG)
        self.session.sent_frame(ident, self.session.serial, self.now)
        self.session.synchronize(ident, self.session.serial)

    def test_startup_and_auth_never_drive(self):
        ident = self.session.open("pc")
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertFalse(self.session.drive(ident, "前進", 25))
        with self.assertRaises(ValueError):
            self.session.open("other")

    def test_sensor_frames_and_all_six_buttons(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.assertEqual(self.session.control.read().frame().decode(), "S15.00,01010#")
        self.distance = None
        self.assertEqual(self.session.control.read().frame().decode(), "S--,01010#")
        self.distance, self.lines = 24.68, "-----"
        self.assertEqual(self.session.control.read().frame().decode(), "S24.68,-----#")
        for key, motion in zip(("前進", "後退", "左折", "右折", "左回転", "右回転"), [(1, 1), (-1, -1), (0, 1), (1, 0), (-1, 1), (1, -1)]):
            for pwm in (25, 28, 31):
                self.now += .16
                self.fresh(i)
                self.assertTrue(self.session.drive(i, key, pwm))
                self.assertEqual((self.motor.motion, self.motor.pwm_percent), (motion, pwm))
                self.session.stop(i)
                self.assertEqual(self.motor.motion, (0, 0))

    def test_one_second_renewals_then_heartbeat_only_does_not_extend_two_seconds(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.assertTrue(self.session.drive(i, "前進", 25))
        for t in range(1, 16):
            self.now += .25
            self.fresh(i)
            self.assertEqual(self.motor.motion, (1, 1))
            if t in (4, 8):
                self.assertTrue(self.session.renew(i))
        self.now = 103.94
        self.fresh(i)
        self.assertEqual(self.motor.motion, (1, 1))
        self.now = 104.0
        self.fresh(i)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.session.blocked, "走行期限切れ")
        self.now += .2
        self.assertFalse(self.session.renew(i))
        self.assertFalse(self.session.drive(i, "前進", 25))
        self.session.stop(i)
        self.assertTrue(self.session.drive(i, "前進", 25))
        self.session.stop(i)
        self.assertEqual(self.motor.motion, (0, 0))

    def test_line_stop_and_distance_stop_latch_and_require_release(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.session.drive(i, "前進", 25)
        self.distance = 2
        self.session.tick()
        self.assertEqual(self.session.blocked, "前方2cm以内")
        self.assertEqual(self.motor.motion, (0, 0))
        self.session.stop(i)
        self.now += .2
        self.assertTrue(self.session.drive(i, "後退", 25))
        self.lines = "11111"
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.session.blocked, "ライン全点黒")
        self.lines = "00000"
        self.now += .2
        self.assertFalse(self.session.renew(i))
        self.assertEqual(self.motor.motion, (0, 0))

    def test_application_can_only_lower_power_or_add_stops(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.session.policy = dict(pwm=20, block="", note="")
        self.session.trial = True
        self.assertFalse(self.session.drive(i, "前進", 31))
        self.session.trial = False
        self.assertTrue(self.session.drive(i, "前進", 31))
        self.assertEqual(self.motor.pwm_percent, 20)
        self.session.policy["pwm"] = 19
        self.session.tick()
        self.assertEqual(self.session.blocked, "車体アプリの停止条件")
        self.assertEqual(self.motor.motion, (0, 0))
        self.session.stop(i)
        self.now += .2
        self.session.policy["block"] = "F"
        self.assertFalse(self.session.drive(i, "前進", 25))
        self.session.policy.update(block="", pwm=31)
        self.assertFalse(self.session.renew(i))
        self.assertEqual(self.motor.motion, (0, 0))

    def test_disconnect_and_expiry_do_not_replay(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.assertTrue(self.session.drive(i, "前進", 25))
        self.assertEqual(self.motor.motion, (1, 1))
        self.now += LEASE + .01
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        j = self.session.open("pc")
        self.assertNotEqual(i, j)
        with self.assertRaises(ValueError):
            self.session.drive(i, "前進", 25)
        self.assertFalse(self.session.drive(j, "前進", 25))

    def test_numeric_control_needs_fresh_video_and_keeps_limits_and_stop_timer(self):
        ident = self.session.open("pc")
        self.assertFalse(self.session.drive(ident, "前進", 25))
        self.fresh(ident)
        for invalid in (0, 32, 99, -1, "２５", "25", True, 25.5):
            with self.assertRaises(ValueError):
                self.session.drive(ident, "前進", invalid)
            self.assertEqual(self.motor.motion, (0, 0))
        self.assertTrue(self.session.drive(ident, "前進", 25, .2))
        self.assertEqual((self.motor.motion, self.motor.pwm_percent), ((1, 1), 25))
        self.now += .21
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.now += .2
        self.fresh(ident)
        self.distance = 1
        self.assertFalse(self.session.drive(ident, "前進", 31))
        self.assertEqual(self.motor.motion, (0, 0))

    def test_stale_frame_repetition_and_sensor_stop(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.distance = 2
        self.assertFalse(self.session.drive(i, "前進", 25))
        self.distance = 20
        self.now += .55
        self.session.synchronize(i, self.session.serial)
        self.now += .49
        self.session.tick()
        self.assertFalse(self.session.drive(i, "前進", 25))

    def test_unsent_or_buffered_frame_does_not_rearm(self):
        ident = self.session.open("pc")
        self.session.publish(JPEG)
        number, at, _ = self.session.latest
        self.session.synchronize(ident, number)  # A guessed serial isn't a transmitted frame.
        self.assertFalse(self.session.drive(ident, "前進", 25))
        self.session.sent_frame(ident, number, at)
        self.now += .6
        self.session.synchronize(ident, number)
        self.now += .41
        self.session.publish(JPEG)  # The camera is active, but the displayed frame is old.
        self.assertFalse(self.session.drive(ident, "前進", 25))

    def test_hold_does_not_resume_after_lost_frames_or_expired_on(self):
        ident = self.session.open("pc")
        self.fresh(ident)
        self.assertTrue(self.session.drive(ident, "前進", 25))
        for _ in range(3):
            self.now += .4
            self.fresh(ident)
        self.assertTrue(self.session.renew(ident))
        for _ in range(5):
            self.now += HOLD_SECONDS / 5 + .01
            self.fresh(ident)
        self.assertEqual(self.motor.motion, (0,0))
        self.assertFalse(self.session.renew(ident))
        self.assertFalse(self.session.drive(ident, "前進", 25))
        self.session.stop(ident)
        self.now += .16
        self.fresh(ident)
        self.assertTrue(self.session.drive(ident, "前進", 25))
        self.now += .6
        self.session.synchronize(ident, 0)
        self.now += .41
        self.assertFalse(self.session.renew(ident))
        self.assertEqual(self.motor.motion, (0,0))

    def test_plain_AP_rejected(self):
        with patch("serve.subprocess.check_output", return_value="\ttype AP\n"):
            with self.assertRaisesRegex(ValueError, "Wi-Fi Direct"):
                bound_address("wlan0")


class TestWire(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        root = Path(cls.tmp.name)
        key, crt = root / "key", root / "cert"
        subprocess.run(["openssl", "req", "-new", "-x509", "-newkey", "rsa:2048", "-nodes",
                        "-days", "1", "-subj", "/CN=aidiy-piecar", "-addext", "subjectAltName=DNS:aidiy-piecar",
                        "-keyout", key, "-out", crt], check=True, capture_output=True)
        cls.server_tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        cls.server_tls.load_cert_chain(crt, key)
        cls.client_tls = ssl.create_default_context(cafile=str(crt))

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    async def test_protocol_must_match_exactly_before_any_session_or_upload(self):
        motor = MockMotor()
        state = Session(Control(motor))
        srv = await asyncio.start_server(handler(state, TOKEN), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=MAX_LINE)
        port = srv.sockets[0].getsockname()[1]
        async with srv:
            for role in ("control", "video"):
                for info in ({}, dict(WIRE, version="0.10"), dict(WIRE, version="0.9.0"),
                             dict(WIRE, version=.1), dict(WIRE, protocol="other")):
                    reader, writer = await asyncio.open_connection("127.0.0.1", port,
                                        ssl=self.client_tls, server_hostname="aidiy-piecar")
                    try:
                        writer.write(json.dumps(dict(role=role, token=TOKEN, **info)).encode() + b"\n")
                        await writer.drain()
                        reply = json.loads(await asyncio.wait_for(reader.readline(), 1))
                        self.assertEqual(reply, {"error": "protocol"})
                        self.assertIsNone(state.id)
                        self.assertEqual(motor.motion, (0, 0))
                    finally:
                        await self.finish(writer)

    async def test_tls_control_and_independent_video(self):
        motor = MockMotor()
        state = Session(Control(motor))
        events = []
        srv = await asyncio.start_server(handler(state, TOKEN, events.append), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=MAX_LINE)
        port = srv.sockets[0].getsockname()[1]

        async def dial():
            reader, writer = await asyncio.open_connection("127.0.0.1", port,
                        ssl=self.client_tls, server_hostname="aidiy-piecar")
            self.addAsyncCleanup(self.finish, writer)
            return reader, writer

        async def send(writer, value):
            writer.write(json.dumps(value).encode() + b"\n")
            await writer.drain()

        async with srv:
            for bad_token in ("wrong-first", "wrong-second"):
                bad, w = await dial()
                await send(w, {"role":"control", "token":bad_token})
                self.assertEqual(await asyncio.wait_for(bad.read(), 1), b"")
            self.assertIsNone(state.id)
            reader, control = await dial()
            await send(control, {"role":"control", "token":TOKEN, **WIRE})
            ident = json.loads(await reader.readline())["session"]
            vidread, vid = await dial()
            await send(vid, {"role":"video", "token":TOKEN, "session":ident, "device":"車載カメラ", **WIRE})
            state.publish(JPEG)
            number, size = struct.unpack(">II", await asyncio.wait_for(vidread.readexactly(8), 1))
            self.assertEqual(await vidread.readexactly(size), JPEG)
            await send(control, dict(id=1, method="listDevices"))
            self.assertEqual(json.loads(await reader.readline())["data"]["version"], VERSION)
            await send(control, dict(id=2, method="heartbeat", seen={"車載カメラ": number}))
            sync = json.loads(await reader.readline())["data"]["sync"]
            await send(control, dict(id=3, method="executeCommand", device="走行部", command="走行を保持",
                                     params={"方向": "右回転", "出力率": 31}, sync=sync))
            self.assertEqual(json.loads(await reader.readline())["data"]["state"], "running")
            self.assertEqual(motor.motion, (1,-1))
            # The video socket can receive another image without acknowledging the previous image.
            state.publish(JPEG)
            second,size = struct.unpack(">II", await vidread.readexactly(8))
            self.assertGreater(second,number)
            self.assertEqual(await vidread.readexactly(size), JPEG)
            await send(control, dict(id=4, method="executeCommand", device="走行部", command="停止", params={}))
            self.assertEqual(json.loads(await reader.readline())["data"], {})
            self.assertEqual(motor.motion,(0,0))
            await self.finish(control)
            await asyncio.sleep(.05)
            self.assertIsNone(state.id)
            self.assertEqual(events, ["TLS connected", "token rejected", "TLS connected", "TLS connected",
                                      "control authenticated", "TLS connected",
                                      "video authenticated", "first frame sent", "frame acknowledged", "control closed"])

    @staticmethod
    async def finish(writer):
        writer.close()
        await writer.wait_closed()

    @unittest.skipUnless(__import__("shutil").which("node"), "requires Node.js")
    async def test_electron_transport_module_with_pi_server(self):
        motor = MockMotor()
        state = Session(Control(motor, lambda: Reading(18.25, "01010")))
        srv = await asyncio.start_server(handler(state, TOKEN), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=MAX_LINE)
        port = srv.sockets[0].getsockname()[1]
        cert = Path(self.tmp.name) / "cert"
        js = Path(__file__).resolve().parents[1] / "aidiy_piecar_direct/remote/transport.cjs"
        program = """
const assert=require("node:assert/strict"), fs=require("node:fs");
const {openTransport}=require(process.argv[1]);
(async()=>{
 const t=await openTransport({remote:"127.0.0.1",local:"127.0.0.1"},
   {port:Number(process.argv[2]),ca:fs.readFileSync(process.argv[3]),token:"a".repeat(43)});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const until=async (check,label)=>{
   const end=performance.now()+1800;
   while(performance.now()<end) {
     const value=check();
     if(value) return value;
     await wait(10);
   }
   assert.fail(label+" "+JSON.stringify(t.status()));
 };
 // 映像を表示し続ける PC を模擬する。操作自体は再送しない。
 let last=0, frames=0;
 const display=setInterval(()=>{
   const frame=t.frame(last);
   if(frame){last=frame.id;frames++;t.acknowledge(last);}
 },30);
 try {
   await until(()=>frames>=3 && t.status().telemetry?.映像確認,"映像確認");
   assert.equal(t.status().mode,"mock");
   assert.equal(t.status().telemetry.距離,18.25);
   assert.deepEqual(t.status().telemetry.ライン,[0,1,0,1,0]);
   const command=async(cmd,motion)=>{
     assert.equal(await t.command(cmd),true,JSON.stringify({cmd,status:t.status()}));
     await until(()=>t.status().motion===motion,motion);
   };
   await command({操作:"開始",方向:"前進",出力率:25},"前進");
   await command({操作:"継続"},"前進");
   await command({操作:"停止"},"停止");
   assert.equal(await t.command({操作:"継続"}),false);
   const stoppedAt=last;
   await wait(160); // 停止後の休止 150 ms を確保
   const pilot=await until(()=>{
     const current=t.observe();
     return current.観測?.映像番号>stoppedAt && current.候補.includes("後退") && current;
   },"停止後の新しい観測");
   assert.equal(pilot.観測.前方距離,18.25);
   assert.equal(pilot.観測.後方距離,null);
   assert.ok(pilot.候補.includes("後退"));
   const move={命令:"後退",走行秒数:0.4,速度倍率:0.5};
   assert.equal(await pilot.実行(move),true);
   assert.equal(await pilot.実行(move),false);
   await until(()=>t.status().motion==="後退","時間指定の後退");
   assert.equal(t.status().telemetry.出力率,13);
   await until(()=>t.status().motion==="停止","時間指定の終了");
   await command({操作:"全体停止"},"停止");
   await command({操作:"強制停止"},"停止");
   assert.equal(t.status().locked,true);
   await until(()=>t.status().telemetry?.強制停止中,"強制停止の確認");
   assert.equal(await t.command({操作:"開始",方向:"後退",出力率:25}),false);
 } finally { clearInterval(display); t.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
        async def produce():
            while True:
                state.publish(JPEG)
                state.tick()
                await asyncio.sleep(.04)

        async with srv:
            p = asyncio.create_task(produce())
            try:
                node = await asyncio.create_subprocess_exec("node", "-e", program, js, str(port), cert,
                                                          stdout=asyncio.subprocess.PIPE,
                                                          stderr=asyncio.subprocess.PIPE)
                try:
                    out, err = await asyncio.wait_for(node.communicate(), 12)
                    self.assertEqual(node.returncode, 0, (out, err))
                    self.assertEqual(motor.motion, (0, 0))
                finally:
                    if node.returncode is None:
                        node.kill()
                        await node.wait()
            finally:
                p.cancel()
                await asyncio.gather(p,return_exceptions=True)
