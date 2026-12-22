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

JPEG = b"\xff\xd8fake\xff\xd9"
TOKEN = "a" * 43


class TestSession(unittest.TestCase):
    def setUp(self):
        self.now = 100
        self.motor = MockMotor()
        self.distance = 15
        clock = lambda: self.now
        self.session = Session(Control(self.motor, lambda: Reading(self.distance), clock), clock=clock)

    def fresh(self, ident):
        self.session.publish(JPEG)
        self.session.sent_frame(ident, self.session.serial, self.now)
        self.session.dispatch(ident, self.session.serial)

    def test_startup_and_auth_never_drive(self):
        ident = self.session.open("pc")
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.session.dispatch(ident, "PA1#"), "XB#")
        with self.assertRaises(ValueError):
            self.session.open("other")

    def test_disconnect_and_expiry_do_not_replay(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.assertEqual(self.session.dispatch(i, "PA1#"), "OK#")
        self.assertEqual(self.motor.motion, (1, 1))
        self.now += LEASE + .01
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        j = self.session.open("pc")
        self.assertNotEqual(i, j)
        with self.assertRaises(ValueError):
            self.session.dispatch(i, "PA1#")
        self.assertEqual(self.session.dispatch(j, "PA1#"), "XB#")

    def test_numeric_control_needs_fresh_video_and_keeps_limits_and_stop_timer(self):
        ident = self.session.open("pc")
        self.assertEqual(self.session.dispatch(ident, "PA25#"), "XB#")
        self.fresh(ident)
        for invalid in ("PA00#", "GA32#", "GA99#", "GA-1#", "GA２５#", "PA005#"):
            with self.assertRaises(ValueError):
                self.session.dispatch(ident, invalid)
            self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.session.dispatch(ident, "PA25#"), "OK#")
        self.assertEqual((self.motor.motion, self.motor.pwm_percent), ((1, 1), 25))
        self.now += .21
        self.session.tick()
        self.assertEqual(self.motor.motion, (0, 0))
        self.now += .2
        self.fresh(ident)
        self.distance = 1
        self.assertEqual(self.session.dispatch(ident, "GA31#"), "XO#")
        self.assertEqual(self.motor.motion, (0, 0))

    def test_stale_frame_repetition_and_sensor_stop(self):
        i = self.session.open("pc")
        self.fresh(i)
        self.distance = 2
        self.assertEqual(self.session.dispatch(i, "PA1#"), "XO#")
        self.distance = 20
        self.now += .55
        self.session.dispatch(i, self.session.serial)
        self.now += .49
        self.session.tick()
        self.assertEqual(self.session.dispatch(i, "PA1#"), "XB#")

    def test_unsent_or_buffered_frame_does_not_rearm(self):
        ident = self.session.open("pc")
        self.session.publish(JPEG)
        number, at, _ = self.session.latest
        self.session.dispatch(ident, number)  # A guessed serial isn't a transmitted frame.
        self.assertEqual(self.session.dispatch(ident, "PA1#"), "XB#")
        self.session.sent_frame(ident, number, at)
        self.now += .6
        self.session.dispatch(ident, number)
        self.now += .41
        self.session.publish(JPEG)  # The camera is active, but the displayed frame is old.
        self.assertEqual(self.session.dispatch(ident, "PA1#"), "XB#")

    def test_hold_does_not_resume_after_lost_frames_or_expired_on(self):
        ident = self.session.open("pc")
        self.fresh(ident)
        self.assertEqual(self.session.dispatch(ident, "GA1#"), "OK#")
        for _ in range(3):
            self.now += .4
            self.fresh(ident)
        self.assertEqual(self.session.dispatch(ident, "R#"), "OK#")
        for _ in range(5):
            self.now += HOLD_SECONDS / 5 + .01
            self.fresh(ident)
        self.assertEqual(self.motor.motion, (0,0))
        self.assertEqual(self.session.dispatch(ident, "R#"), "XB#")
        self.assertEqual(self.session.dispatch(ident, "GA1#"), "XB#")
        self.session.dispatch(ident, "stop")
        self.now += .16
        self.fresh(ident)
        self.assertEqual(self.session.dispatch(ident, "GA1#"), "OK#")
        self.now += .6
        self.session.dispatch(ident, 0)
        self.now += .41
        self.assertEqual(self.session.dispatch(ident, "R#"), "XB#")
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

    async def test_tls_control_and_independent_video(self):
        motor = MockMotor()
        state = Session(Control(motor))
        events = []
        srv = await asyncio.start_server(handler(state, TOKEN, events.append), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=512)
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
            await send(control, {"role":"control", "token":TOKEN})
            ident = json.loads(await reader.readline())["session"]
            vidread, vid = await dial()
            await send(vid, {"role":"video", "token":TOKEN, "session":ident})
            state.publish(JPEG)
            number, size = struct.unpack(">II", await asyncio.wait_for(vidread.readexactly(8), 1))
            self.assertEqual(await vidread.readexactly(size), JPEG)
            await send(control,number)
            self.assertTrue(json.loads(await reader.readline())["reply"].startswith("S"))
            await send(control,"PF3#")
            self.assertEqual(json.loads(await reader.readline())["reply"], "OK#")
            self.assertEqual(motor.motion, (1,-1))
            # The video socket can receive another image without acknowledging the previous image.
            state.publish(JPEG)
            second,size = struct.unpack(">II", await vidread.readexactly(8))
            self.assertGreater(second,number)
            self.assertEqual(await vidread.readexactly(size), JPEG)
            await send(control,"stop")
            self.assertEqual(json.loads(await reader.readline())["reply"], "OK#")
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
        state = Session(Control(motor))
        srv = await asyncio.start_server(handler(state, TOKEN), "127.0.0.1", 0,
                                         ssl=self.server_tls, limit=512)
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
 try {
   let last=0, frames=0;
   for(let i=0;i<20 && frames<3;i++){
     const frame=t.frame(last);
     if(frame){ last=frame.id;frames++;t.acknowledge(last); }
     await wait(35);
   }
   assert.equal(frames,3);
   await wait(180);
   assert.equal(t.status().hold,true);
   assert.equal(t.status().pwmMax,31);
   assert.equal(t.status().mode,"mock");
   const command=async(cmd,reply,motion)=>{
     const seq=t.status().replySeq;
     assert.ok(t.command(cmd));
     for(let i=0;i<50 && t.status().replySeq===seq;i++)await wait(10);
     assert.equal(t.status().replySeq,seq+1);
     assert.equal(t.status().reply,reply);
     assert.equal(t.status().motion,motion);
   };
   await command("GA25#","OK#","F");
   await command("R#","OK#","F");
   await command("stop","OK#","stop");
   await command("R#","XB#","stop");
 } finally { t.close(); }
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
                    out, err = await asyncio.wait_for(node.communicate(), 6)
                    self.assertEqual(node.returncode, 0, (out, err))
                    self.assertEqual(motor.motion, (0, 0))
                finally:
                    if node.returncode is None:
                        node.kill()
                        await node.wait()
            finally:
                p.cancel()
                await asyncio.gather(p,return_exceptions=True)
