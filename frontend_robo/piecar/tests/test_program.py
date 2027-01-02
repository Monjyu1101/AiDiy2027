"""一時鍵とループバックTLSで車載アプリの送受信・確定・復旧を確認する。"""
import asyncio
import base64
from datetime import datetime
import json
import os
from pathlib import Path
import shutil
import ssl
import subprocess
import sys
import tempfile
import unittest

DIRECT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(DIRECT / "raspi"), str(DIRECT / "sd")]
from direct_program import FORMAT, MAX_SOURCE, Programs, Worker, digest, factory_source, header
from prepare_card import CERT, SIGNER, MONITOR, find_openssl, prepare_monitor, update_public_key
from serve import Session, handler
from piecar_control import Control, MockMotor, Reading
from robo_protocol import MAX_LINE, PROTOCOL, VERSION, encode
from piecar_monitor import STANDBY, monitor
from piecar_lcd import render

ROOT = DIRECT / "aidiy_piecar/remote"
TOKEN = "a" * 43
SOURCE = factory_source()
MONITOR_SOURCE = (DIRECT.parent / "piecar/raspi/piecar_monitor.py").read_bytes().replace(b"\r\n", b"\n")


class Fixture:
    def use_realtime_loop(self):
        # TLS の結合試験は実機と同じ短い期限で映像表示・応答を検査する。
        # unittest のタスクごとの生成元追跡はこのループに限り止める。期限は変更しない。
        loop = asyncio.get_running_loop()
        self.addCleanup(loop.set_debug, loop.get_debug())
        loop.set_debug(False)

    def setUp(self):
        # 車体コードと、そこから起動する子も openssl を直接実行する。
        # Windows ではカード準備と同じ検出先を、この試験の間だけ追加する。
        if sys.platform == "win32" and not shutil.which("openssl"):
            folder = str(Path(find_openssl()).parent)
            previous = os.environ.get("PATH")
            if previous is None:
                self.addCleanup(os.environ.pop, "PATH", None)
            else:
                self.addCleanup(os.environ.__setitem__, "PATH", previous)
            os.environ["PATH"] = previous + os.pathsep + folder if previous else folder
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.pc = Path(tmp.name) / "pc"
        self.pi = Path(tmp.name) / "pi"
        self.pc.mkdir()
        self.pi.mkdir()
        self.cert = self.pi / "cert.pem"
        self.key = self.pi / "key.pem"
        subprocess.run(["openssl", "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256",
                        "-nodes", "-subj", "/CN=aidiy-piecar", "-addext", "subjectAltName=DNS:aidiy-piecar",
                        "-days", "1", "-keyout", self.key, "-out", self.cert], check=True, capture_output=True)
        (self.pc / CERT).write_bytes(self.cert.read_bytes())
        (self.pi / "update.pub").write_bytes(update_public_key(self.pc))
        self.store = Programs(self.cert)

    def sign(self, source, version=1):
        body = self.pc / "message"
        body.write_bytes(f"{FORMAT}\n{self.store.device}\n{version}\n{digest(source)}\n".encode("ascii"))
        signature = subprocess.run(["openssl", "pkeyutl", "-sign", "-inkey", self.pc / SIGNER,
                                    "-rawin", "-in", body], capture_output=True, check=True).stdout
        return {"v": version, "size": len(source), "sha": digest(source),
                "sig": base64.b64encode(signature).decode("ascii")}


class Verification(Fixture, unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    def test_first_program_and_manual_stage_include_identical_monitor(self):
        prepare_monitor(self.pc, self.cert.read_bytes())
        js = """
const assert = require("node:assert/strict");
const {stage, staged} = require(process.argv[1] + "/program.cjs");
const dir = process.argv[2], ca = require("node:fs").readFileSync(dir+"/piecar-wifi-cert.pem");
(async()=>{
  const first = await staged(ca,dir);
  assert.equal(first.info.v,4);
  assert.equal(await staged(Buffer.from("other car"),dir),null);
  await stage(dir);
  const next = await staged(ca,dir);
  assert.ok(next.info.v > 1);
  assert.equal(next.info.sha,first.info.sha);
  assert.ok(next.source.equals(first.source));
})().catch(e=>{console.error(e);process.exitCode=1});
"""
        subprocess.run(["node", "-e", js, ROOT, self.pc], check=True, timeout=15)

    def test_application_signature_is_bound_to_device_version_and_body(self):
        source = SOURCE + b"\n"
        info = self.sign(source)
        self.assertEqual(self.store.offer(info), "send")
        for values in (dict(size=MAX_SOURCE + 1), dict(size=-1), dict(v=True), dict(v=0), dict(sha="x"),
                       dict(sig=""), dict(name="other.py")):
            with self.assertRaises(ValueError):
                header(dict(info, **values))
        for values in (dict(v=3), dict(sha="f" * 64), dict(sig=self.sign(source, 2)["sig"])):
            with self.assertRaises(subprocess.CalledProcessError):
                self.store.offer(dict(info, **values))
        with self.assertRaises(ValueError):
            self.store.stage(info, source[:-1] + b"!")
        self.cert.write_bytes(self.cert.read_bytes() + b"\n")
        with self.assertRaises(subprocess.CalledProcessError):
            Programs(self.cert).offer(info)
        self.assertFalse(self.store.state.exists())

    def test_trial_needs_confirmation_and_failed_version_is_not_replayed(self):
        source = SOURCE + b"\n"
        info = self.sign(source)
        release = self.store.stage(info, source)
        self.assertEqual(Programs(self.cert).source(), SOURCE)
        self.assertEqual(Programs(self.cert).offer(info), "skipped")
        self.store.confirm(release)
        self.assertEqual(Programs(self.cert).source(), source)
        self.assertEqual(Programs(self.cert).offer(info), "same")
        next_source = source + b"\n"
        second = self.sign(next_source, 2)
        self.store.confirm(self.store.stage(second, next_source))
        self.assertEqual(Programs(self.cert).source(), next_source)
        self.store.rollback()
        self.assertEqual(Programs(self.cert).source(), source)
        self.assertEqual(Programs(self.cert).offer(second), "skipped")
        self.store.rollback()
        self.assertEqual(Programs(self.cert).source(), SOURCE)

    def test_corrupted_active_record_never_runs_and_previous_is_verified(self):
        first, second = SOURCE + b"\n", SOURCE + b"\n\n"
        for v, src in enumerate((first, second), 1):
            self.store.confirm(self.store.stage(self.sign(src, v), src))
        state = json.loads(self.store.state.read_text(encoding="utf-8"))
        state["active"]["data"] = base64.b64encode(second + b"!").decode("ascii")
        self.store.state.write_text(json.dumps(state), encoding="utf-8")
        recovered = Programs(self.cert)
        self.assertEqual(recovered.source(), first)
        self.assertEqual(recovered.offer(None), "rollback")
        self.assertEqual(recovered.highest, 2)


class ApplicationProtocol(unittest.IsolatedAsyncioTestCase):
    async def test_lcd_is_graphics_only_and_uses_both_sensor_and_motor_state(self):
        worker = Worker()
        self.addAsyncCleanup(worker.close)
        await worker.start(SOURCE, installed=True)
        for data, direction, power, mode in (("S--,-----#", "stop", 0, "mock"),
                                            ("S45.10,10-01#", "L", 28, "drive-v4"),
                                            ("S1.50,11111#", "stop", 0, "drive-v4")):
            reply = await worker.sample(data, direction, lcd=(power, mode))
            self.assertEqual(render(reply["lcd"]), render(monitor(data, direction, power, mode)))
            self.assertNotIn("lcd", await worker.sample(data, direction))
        bad = Worker()
        self.addAsyncCleanup(bad.close)
        with self.assertRaisesRegex(ValueError, "LCD"):
            await bad.start(SOURCE.replace(b"    return draw", b"    return [['gpio',17,0,0,0,0]]"))

    async def test_factory_worker_handles_missing_and_real_samples(self):
        worker = Worker()
        self.addAsyncCleanup(worker.close)
        await worker.start(SOURCE)
        self.assertEqual((worker.fps, worker.quality), (15, 70))
        self.assertEqual((await worker.sample("S--,-----#", "stop"))["note"], "ライン未取得・微速")
        self.assertEqual((await worker.sample("S2.00,00100#", "F"))["note"], "前方2cm以内")
        self.assertEqual((await worker.sample("S--,11111#", "B"))["note"], "ライン検出・微速")

    async def test_updated_worker_runs_under_restricted_account(self):
        worker = Worker()
        self.addAsyncCleanup(worker.close)
        await worker.start(SOURCE, installed=True)
        self.assertEqual((await worker.sample("S--,-----#", "stop"))["pwm"], 100)
        if sys.platform.startswith("linux") and __import__("os").geteuid() == 0:
            proc = Path("/proc") / str(worker.process.pid)
            flags = (proc / "status").read_text(encoding="utf-8")
            self.assertRegex(flags, r"Uid:\s+65534\s")
            self.assertRegex(flags, r"NoNewPrivs:\s+1")
            self.assertNotEqual((proc / "ns/net").readlink(), Path("/proc/self/ns/net").readlink())

    async def test_unusable_or_out_of_range_app_fails_before_driving(self):
        for source in (b"bad syntax !", SOURCE.replace(b'"pwm": 100', b'"pwm": 101'),
                       SOURCE.replace(b'"fps": 15', b'"fps": 99'),
                       SOURCE.replace(b'"block": ""', b'"block": "unknown"')):
            worker = Worker()
            try:
                with self.assertRaises(ValueError):
                    await worker.start(source)
            finally:
                await worker.close()


class Transmission(Fixture, unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.use_realtime_loop()
        self.motor = MockMotor()
        self.state = Session(Control(self.motor, lambda: Reading(15.25, "00100")))
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(self.cert, self.key)
        self.client = ssl.create_default_context(cafile=str(self.cert))
        self.stages = []
        def load():
            self.stages.append("load")
            return self.store
        self.server = await asyncio.start_server(handler(self.state, TOKEN, self.stages.append, load),
                                                 "127.0.0.1", 0, ssl=tls, limit=MAX_LINE)
        self.port = self.server.sockets[0].getsockname()[1]

    async def asyncTearDown(self):
        self.server.close()
        await self.server.wait_closed()
        for _ in range(150):
            if self.stages.count("control authenticated") == self.stages.count("control closed"):
                break
            await asyncio.sleep(.02)
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertEqual(self.stages.count("control authenticated"), self.stages.count("control closed"))

    async def dial(self, info=None, token=TOKEN, **fields):
        reader, writer = await asyncio.open_connection("127.0.0.1", self.port, ssl=self.client,
                                                       server_hostname="aidiy-piecar")
        writer.write(json.dumps(dict(role="control", token=token, program=info, protocol=PROTOCOL, version=VERSION, **fields)).encode() + b"\n")
        await writer.drain()
        return reader, writer

    async def test_authenticated_init_before_saved_app_and_upload_and_only_for_control(self):
        from unittest.mock import Mock, patch
        self.state.mode = "drive-v4"
        self.state.sensors = Mock()
        self.state.lcd = Mock(closed=False)
        self.state.standby()
        self.state.lcd.submit.assert_called_once_with(monitor("S15.25,00100#", "stop", 0, "idle"))
        gate, started = asyncio.Event(), asyncio.Event()
        async def sweep(motor, sensors):
            self.assertIs(motor, self.motor)
            self.assertIs(sensors, self.state.sensors)
            started.set()
            await gate.wait()
        with patch("serve.connect_sonar", side_effect=sweep) as motion:
            bad, w = await self.dial(token="bad")
            self.assertEqual(await bad.read(), b"")
            w.close()
            await w.wait_closed()
            invalid, w = await self.dial(localTime=dict(unixMs=1, offsetMinutes=1024))
            self.assertEqual(await invalid.read(), b"")
            w.close()
            await w.wait_closed()
            motion.assert_not_called()
            source = SOURCE + b"\n# test app"
            reader, writer = await self.dial(self.sign(source), localTime=dict(unixMs=1798186500000, offsetMinutes=540))
            await asyncio.wait_for(started.wait(), 2)
            self.assertTrue(self.state.preparing and self.state.aligning)
            self.assertIsNone(self.state.robot)
            self.assertIsNone(self.state.policy)
            self.assertNotIn("load", self.stages)
            self.assertEqual(self.motor.motion, (0, 0))
            self.assertIn("+09:00", self.state.history.store.recent[-1])
            extra, w = await self.dial()
            self.assertEqual(await extra.read(), b"")
            w.close()
            await w.wait_closed()
            gate.set()
            self.assertEqual(json.loads(await reader.readline())["upload"], FORMAT)
            self.assertLess(self.stages.index("sonar centered"), self.stages.index("load"))
            writer.write(source)
            welcome = json.loads(await reader.readline())
            self.assertEqual(welcome["program"], "testing")
            self.assertFalse(self.state.preparing)
            self.state.lcd.submit.reset_mock()
            self.state.standby()
            self.state.lcd.submit.assert_not_called()
            self.assertEqual(motion.await_count, 1)
            writer.close()
            await writer.wait_closed()

    async def test_disconnect_during_sweep_never_opens_an_application(self):
        from unittest.mock import patch
        self.state.mode = "drive-v4"
        started, gate = asyncio.Event(), asyncio.Event()
        async def sweep(*_):
            started.set()
            await gate.wait()
        with patch("serve.connect_sonar", side_effect=sweep):
            reader, writer = await self.dial()
            await asyncio.wait_for(started.wait(), 2)
            writer.close()
            await writer.wait_closed()
            gate.set()
            async with asyncio.timeout(2):
                while "control closed" not in self.stages:
                    await asyncio.sleep(.01)
        self.assertNotIn("load", self.stages)
        self.assertIsNone(self.state.id)
        self.assertFalse(self.state.aligning)
        self.assertEqual(self.motor.motion, (0, 0))

    async def command(self, reader, writer, n, method, **fields):
        writer.write(encode(dict(id=n, method=method, **fields)))
        await writer.drain()
        reply = json.loads(await asyncio.wait_for(reader.readline(), 2))
        self.assertEqual(reply["id"], n)
        return reply

    async def hold(self, reader, writer, *, displayed=True):
        await self.command(reader, writer, 1, "listDevices")
        seen = {"車載カメラ": self.state.serial} if displayed else {}
        reply = await self.command(reader, writer, 2, "heartbeat", seen=seen)
        return await self.command(reader, writer, 3, "executeCommand", device="操縦部", command="操縦",
                                  sync=reply["data"]["sync"], params={"左輪推力": 25/100, "右輪推力": 25/100, "操縦秒数": 1.95})

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_node_live_updates_over_one_tls_session(self):
        self.state.lcd = type("LCD", (), {"submit": staticmethod(lambda _: None)})()
        self.state.control.read = lambda: Reading(17.15, "00100", 3, 1000)
        js = """
const assert=require("node:assert/strict"),fs=require("node:fs");
const {openTransport}=require(process.argv[1]+"/transport.cjs");
const dir=process.argv[2], wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const cfg={ca:fs.readFileSync(dir+"/piecar-wifi-cert.pem"),token:"a".repeat(43),
           port:Number(process.argv[3]),programDir:dir};
const pair={remote:"127.0.0.1",local:"127.0.0.1"};
(async()=>{
  const t=await openTransport(pair,cfg);
  const timer=setInterval(()=>{const frame=t.frame(0); if(frame) t.acknowledge(frame.id);},30);
  const versions={};
  try {
    const devices=t.status().moduleDevices;
    assert.deepEqual([...devices].sort(),["前方距離計","操縦部","車体","床面センサー","車載カメラ","液晶"].sort());
    await assert.rejects(t.updateModule("../前方距離計"));
    for(const device of devices){
      for(let i=0;i<100 && !t.status().telemetry?.映像確認;i++) await wait(20);
      assert.equal(t.status().telemetry.映像確認,true);
      const prev=await t.moduleStatus(device);
      assert.equal(prev.version,0);
      const pending=t.updateModule(device);
      assert.equal(t.status().updating,true);
      assert.equal(await t.command({命令:"操縦",左輪推力:20/100,右輪推力:20/100,操縦秒数:1.95}),false);
      const updated=await pending;
      assert.equal(updated.state,"updated");
      assert.notEqual(updated.sha,prev.sha);
      assert.equal(t.status().updating,false);
      versions[device]=updated;
    }
    await wait(200);
    assert.equal(t.status().motion,"停止");
    assert.ok(Math.abs(t.status().telemetry.距離-17.15)<0.000001);
    assert.equal((await t.updateModule("前方距離計")).version,versions.前方距離計.version);
    const front=versions.前方距離計;
    const change=async operation=>{
      await wait(220);
      const result=await operation();
      assert.equal(t.status().updating,false);
      return result;
    };
    await assert.rejects(change(()=>t.removeModule("前方距離計",{...front,version:front.version-1})));
    const removed=await change(()=>t.removeModule("前方距離計",front));
    assert.equal(removed.state,"removed");
    assert.equal(removed.version,0);
    assert.equal(removed.highestVersion,front.version);
    assert.notEqual(removed.sha,front.sha);
    versions.前方距離計=removed;
    await assert.rejects(change(()=>t.removeModule("前方距離計",removed)));
  } finally {clearInterval(timer);t.close();}
  await wait(450);
  const next=await openTransport(pair,cfg);
  try {
    for(const [device,result] of Object.entries(versions)){
      assert.equal((await next.moduleStatus(device)).sha,result.sha);
    }
  } finally {next.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
        async def watch():
            while True:
                self.state.tick()
                self.assertEqual(self.motor.motion, (0, 0))
                if not self.state.preparing:
                    self.state.publish(b"\xff\xd8test\xff\xd9")
                await asyncio.sleep(.025)

        task = asyncio.create_task(watch())
        try:
            process = await asyncio.create_subprocess_exec("node", "-e", js, ROOT, self.pc, str(self.port),
                                                           stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
            try:
                _, err = await asyncio.wait_for(process.communicate(), 30)
                self.assertEqual(process.returncode, 0, err.decode("utf-8", "replace"))
            finally:
                if process.returncode is None:
                    process.kill()
                    await process.wait()
            self.assertEqual(self.stages.count("control authenticated"), 2)
            events = [json.loads(row) for row in self.state.history.store.events]
            sessions = [row for row in events if row["イベント"] == "接続初期化"]
            # 実際の Node クライアントで 2 回接続。映像の購読や部品交換では再同期しない。
            self.assertEqual(len(sessions), 2)
            for row in sessions:
                self.assertTrue(row["日時同期"])
                self.assertEqual(row["通信"], "Wi-Fi")
                self.assertIsNotNone(datetime.fromisoformat(row["時刻"]).utcoffset())
            self.assertLess(sessions[0]["起動秒"], sessions[1]["起動秒"])
            self.assertEqual(len(list(self.pi.glob("module-v1-*.json"))), 6)
            self.assertFalse(self.store.state.exists())
        finally:
            task.cancel()
            if not task.cancelled():
                result, = await asyncio.gather(task, return_exceptions=True)
                if not isinstance(result, asyncio.CancelledError):
                    raise result

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_node_pilot_registers_loops_back_then_stops_and_removes_over_tls(self):
        # 接続先も署名鍵も一時の試験用。カメラ検出だけを差し替え、操縦は MockMotor で観測。
        from unittest.mock import patch
        from piecar_camera import VideoFaces
        self.state.control.read = lambda: Reading(102.9, "00000", 5, 6000)
        script = """
const assert=require("node:assert/strict"),fs=require("node:fs");
const root=process.argv[1],dir=process.argv[2],wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let sign=-1;
require(root+"/hands.cjs").handWorker=()=>({state:"ready",detect:(_id,_jpeg,cb)=>cb(sign),close(){}});
const {openTransport}=require(root+"/transport.cjs");
const cfg={ca:fs.readFileSync(dir+"/piecar-wifi-cert.pem"),token:"a".repeat(43),
  port:Number(process.argv[3]),programDir:dir,focused:()=>true,lowPower:.25};
const pair={remote:"127.0.0.1",local:"127.0.0.1"};
(async()=>{
 const t=await openTransport(pair,cfg,reason=>{if(reason)console.error(reason);});
 let n=0;
 const poll=setInterval(()=>{const f=t.frame(n); if(f) t.acknowledge(n=f.id);},15);
 const until=async(test,message)=>{
   for(let i=0;i<300;i++){if(test(t.status()))return;await wait(20);}
   throw Error(message+" "+JSON.stringify(t.status().faces));
 };
 try {
   assert.equal(t.status().pilotAvailable,true);
   assert.equal(t.status().moduleDevices.includes("自律操縦"),false);
   await assert.rejects(t.updateModule("自律操縦"));
   await until(s=>s.telemetry?.映像確認,"camera");
   assert.equal(t.status().faces.enabled,false);
   assert.equal(await t.pilot(true),true);
   assert.equal(t.status().faces.enabled,true);
   assert.equal(t.status().faces.ready,true);
   await until(s=>s.telemetry?.角度===-15,"loopback");
   sign=0;
   await until(s=>s.telemetry?.角度===0,"recentering");
   await until(s=>s.faces.label==="顔に接近中","drive");
   await until(s=>s.faces.label==="向きと距離を確認中","rest");
   await until(s=>s.faces.label==="顔に接近中","next drive");
   assert.equal(await t.pilot(false),true);
   assert.equal(t.status().faces.automatic,false);
   assert.equal(t.status().faces.enabled,false);
   await until(s=>s.motion==="停止"&&!s.updating,"stop");
   const entries=await t.getLogs();
   assert.ok(entries.some(i=>i.機器名==="自律操縦" && i.イベント==="部品除去"));
   await until(s=>s.faces.ready&&!s.faces.blocked,"reactivate");
   assert.equal(await t.pilot(true,false,true,"オフ",false),true);
   assert.equal(t.status().faces.enabled,false);
   assert.equal(t.status().faces.automatic,true);
   assert.equal(await t.pilot(false),true);
   assert.equal(t.status().faces.automatic,false);
   assert.equal(t.status().faces.enabled,false);
 } finally { clearInterval(poll);t.close(); }
 await wait(350);
 const next=await openTransport(pair,cfg);
 try {assert.equal(next.status().faces.automatic,false);} finally {next.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
        async def watch():
            index = 0
            while True:
                self.state.tick()
                if self.state.id and not self.state.preparing:
                    if index % 10 == 0:
                        self.state.publish(b"\xff\xd8test\xff\xd9")
                    robot = self.state.robot
                    if robot and robot.modules.pilot:
                        pilot = robot.modules.pilot
                        if not pilot.running:
                            self.assertEqual(self.motor.motion, (0, 0))
                index += 1
                await asyncio.sleep(.02)

        task = asyncio.create_task(watch())
        try:
            with (patch("piecar_camera.FaceFinder.find", return_value=(1, 4000, 3000, 2000, 3200)),
                  patch.object(self.motor, "drive_pair", wraps=self.motor.drive_pair) as drive):
                process = await asyncio.create_subprocess_exec("node", "-e", script, ROOT, self.pc, str(self.port),
                                                              stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
                try:
                    _, err = await asyncio.wait_for(process.communicate(), 30)
                    self.assertEqual(process.returncode, 0, err.decode("utf-8", "replace"))
                finally:
                    if process.returncode is None:
                        process.kill()
                        await process.wait()
            # オフの応答が 20 ms より早くても見落とさないよう、実際にドライバーへ渡った値を検査。
            self.assertGreaterEqual(drive.call_count, 2)
            self.assertEqual({call.args for call in drive.call_args_list}, {(25., 25.)})
            events = [json.loads(row) for row in self.state.history.store.events]
            self.assertEqual(sum(e["機器名"] == "自律操縦" and e["イベント"] == "部品除去" for e in events), 2)
            self.assertEqual([e["有効"] for e in events if e["イベント"] == "顔追跡切替"], [True, False])
            self.assertEqual(list(self.pi.glob("module-v1-*.json")), [])
        finally:
            task.cancel()
            if not task.cancelled():
                result, = await asyncio.gather(task, return_exceptions=True)
                if not isinstance(result, asyncio.CancelledError):
                    raise result

    async def test_prepared_monitor_uploads_once_and_returns_to_standby_when_disconnected(self):
        prepare_monitor(self.pc, self.cert.read_bytes())
        record = json.loads((self.pc / MONITOR).read_text(encoding="utf-8"))
        source = base64.b64decode(record["data"])
        # 未更新の工場版から PC 版へ実際に転送する場合も検証する。
        self.store.factory = SOURCE + b"\n# prior factory\n"
        self.assertTrue(source.startswith(MONITOR_SOURCE))
        self.assertEqual(source, SOURCE)
        frames = asyncio.Queue()
        self.state.lcd = type("LCD", (), {"submit": staticmethod(frames.put_nowait)})()
        reader, writer = await self.dial(record["info"])
        self.assertEqual(json.loads(await reader.readline()), {"upload": FORMAT, "protocol": PROTOCOL, "version": VERSION})
        writer.write(source)
        hello = json.loads(await reader.readline())
        self.assertEqual(hello["program"], "testing")
        self.state.publish(b"\xff\xd8test\xff\xd9")
        self.state.sent_frame(hello["session"], self.state.serial, self.state.clock())
        self.assertEqual((await self.hold(reader, writer))["data"]["state"], "running")
        self.assertIn("program confirmed", self.stages)
        self.assertEqual(self.state.control.direction, "F")
        # 最初のサンプルが操縦直前の場合もある。接続中の実際の出力率を待つ。
        expected = monitor("S15.25,00100#", "F", 15, "mock")
        for _ in range(4):
            if await asyncio.wait_for(frames.get(), .6) == expected:
                break
        else:
            self.fail("driving state not displayed")
        writer.close()
        await writer.wait_closed()
        while (await asyncio.wait_for(frames.get(), 1)) is not STANDBY:
            pass
        self.assertEqual(self.motor.motion, (0, 0))
        for _ in range(80):
            if "control closed" in self.stages:
                break
            await asyncio.sleep(.01)
        again, writer = await self.dial(record["info"])
        self.assertEqual(json.loads(await again.readline())["program"], "same")
        writer.close()
        await writer.wait_closed()
        self.assertEqual(self.stages.count("program verified"), 1)

    async def test_no_upload_on_wrong_token_or_invalid_signature(self):
        info = self.sign(SOURCE + b"\n")
        reader, writer = await self.dial(info, "wrong")
        self.assertEqual(await reader.read(), b"")
        writer.close()
        reader, writer = await self.dial(dict(info, v=2))
        self.assertEqual(json.loads(await reader.readline()), {"error": "program"})
        writer.close()
        self.assertFalse(self.store.state.exists())

    async def test_incomplete_transfer_and_second_controller_are_refused(self):
        source = SOURCE + b"\n"
        reader, writer = await self.dial(self.sign(source))
        self.assertEqual(json.loads(await reader.readline())["upload"], FORMAT)
        writer.write(source[:20])
        other, second = await self.dial()
        self.assertEqual(await other.read(), b"")
        second.close()
        with self.assertRaises(ValueError):
            self.state.drive(self.state.id, (25/100, 25/100))
        writer.close()
        await writer.wait_closed()
        self.assertFalse(self.store.state.exists())

    async def test_confirm_failure_while_waiting_refuses_drive_and_closes_once(self):
        from unittest.mock import patch
        from direct_program import Application
        started, release = asyncio.Event(), asyncio.Event()

        async def fail_save(*_args, **_kwargs):
            started.set()
            await release.wait()
            raise OSError("simulated write failure")

        source = SOURCE + b"\n# failed save"
        reader, writer = await self.dial(self.sign(source))
        self.assertEqual(json.loads(await reader.readline())["upload"], FORMAT)
        writer.write(source)
        welcome = json.loads(await reader.readline())
        self.assertEqual(welcome["program"], "testing")
        with patch.object(Application, "confirm", side_effect=fail_save) as commit:
            try:
                self.state.publish(b"\xff\xd8test\xff\xd9")
                self.state.sent_frame(welcome["session"], self.state.serial, self.state.clock())
                rejected = await self.hold(reader, writer)
                self.assertTrue(started.is_set(), (self.stages, self.state.trial, self.state.fresh(), rejected))
                self.assertEqual(rejected["error"]["code"], "PRECONDITION")
                for number in (4, 5):
                    self.assertEqual((await self.command(reader, writer, number, "heartbeat"))["result"], "OK")
                self.assertTrue(self.state.trial)
                self.assertEqual(self.motor.motion, (0, 0))
                commit.assert_awaited_once()
            finally:
                release.set()
            self.assertEqual(await asyncio.wait_for(reader.read(), 2), b"")
        self.assertIsNone(self.state.id)
        self.assertNotIn("program confirmed", self.stages)
        self.assertEqual(Programs(self.cert).source(), SOURCE)
        events = [json.loads(row) for row in self.state.history.store.events]
        self.assertTrue(any(event["イベント"] == "更新確定失敗" for event in events))
        writer.close()
        await writer.wait_closed()

    async def test_disconnect_before_display_keeps_old_version(self):
        source = SOURCE + b"\n"
        reader, writer = await self.dial(self.sign(source))
        self.assertEqual(json.loads(await reader.readline())["upload"], FORMAT)
        writer.write(source)
        welcome = json.loads(await reader.readline())
        self.assertEqual(welcome["program"], "testing")
        rejected = await self.hold(reader, writer, displayed=False)
        self.assertEqual(rejected["error"]["code"], "PRECONDITION")
        self.assertEqual(self.motor.motion, (0, 0))
        writer.close()
        await writer.wait_closed()
        self.assertEqual(Programs(self.cert).source(), SOURCE)

    async def test_bad_start_returns_previous_version_and_stays_stopped(self):
        source = b"bad syntax !"
        reader, writer = await self.dial(self.sign(source))
        self.assertEqual(json.loads(await reader.readline())["upload"], FORMAT)
        writer.write(source)
        welcome = json.loads(await reader.readline())
        self.assertEqual(welcome["program"], "rollback")
        self.assertEqual(welcome["sha"], digest(SOURCE))
        self.assertEqual(Programs(self.cert).source(), SOURCE)
        writer.close()
        await writer.wait_closed()

    async def test_reversed_translation_rejected_before_trial_without_moving(self):
        source = SOURCE.replace('{**引数, "出力上限": 100}'.encode(), '{**引数, "出力上限": 100, "左輪推力": -1}'.encode())
        self.assertNotEqual(source, SOURCE)
        reader, writer = await self.dial(self.sign(source))
        self.assertEqual(json.loads(await reader.readline())["upload"], FORMAT)
        writer.write(source)
        welcome = json.loads(await reader.readline())
        self.assertEqual(welcome["program"], "rollback")
        self.assertEqual(welcome["sha"], digest(SOURCE))
        self.assertEqual(self.motor.motion, (0, 0))
        self.assertIsNone(self.store.active)
        writer.close()
        await writer.wait_closed()

    async def test_running_worker_loss_stops_and_rolls_back_to_factory(self):
        source = SOURCE.replace(b"    distance, lines =", b'    if motion == "F" and sensor == "S15.25,00100#":\n'
                                b'        raise SystemExit(1)\n    distance, lines =')
        self.store.confirm(self.store.stage(self.sign(source), source))
        reader, writer = await self.dial()
        welcome = json.loads(await reader.readline())
        self.assertEqual(welcome["sha"], digest(source))
        self.state.publish(b"\xff\xd8test\xff\xd9")
        self.state.sent_frame(welcome["session"], self.state.serial, self.state.clock())
        self.assertEqual((await self.hold(reader, writer))["data"]["state"], "running")
        self.assertEqual(self.state.control.direction, "F")
        for _ in range(50):
            if self.state.id is None:
                break
            await asyncio.sleep(.01)
        self.assertIsNone(self.state.id)
        self.assertEqual(self.motor.motion, (0, 0))
        writer.close()
        await writer.wait_closed()
        for _ in range(100):
            if "program rollback" in self.stages:
                break
            await asyncio.sleep(.02)
        self.assertIn("program rollback", self.stages)
        self.assertEqual(Programs(self.cert).source(), SOURCE)

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_node_signs_pi_verifies_and_confirms_after_telemetry_and_video(self):
        source = SOURCE.replace(b'"pwm": 100', b'"pwm": 20')
        (self.pc / "direct_app.py").write_bytes(source)
        js = """
const assert=require("node:assert/strict"), fs=require("node:fs");
const {stage,staged}=require(process.argv[1]+"/program.cjs");
const {openTransport}=require(process.argv[1]+"/transport.cjs");
const dir=process.argv[2], wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ca=fs.readFileSync(dir+"/piecar-wifi-cert.pem");
 const sha=await stage(dir,dir+"/direct_app.py");
 const program=await staged(ca,dir);
 assert.equal(await staged(Buffer.from("other"),dir),null);
 const cfg={ca,token:"a".repeat(43),port:Number(process.argv[3]),program};
 const pair={remote:"127.0.0.1",local:"127.0.0.1"};
 const t=await openTransport(pair,cfg);
 try {
   assert.equal(t.status().program,"testing");
   assert.equal(t.status().protocol,"aidiy.robo");
   assert.equal(t.status().version,"0.10.0");
   assert.equal(t.status().programHash,sha.slice(0,8));
   assert.equal(await t.command({命令:"操縦",左輪推力:25/100,右輪推力:25/100,操縦秒数:1.95}),false);
   for(let i=0;i<100 && !t.frame(0);i++) await wait(20);
   assert.ok(t.frame(0));
   t.acknowledge(t.frame(0).id);
   for(let i=0;i<100 && t.status().program==="testing";i++) await wait(20);
   assert.equal(t.status().program,"updated");
   assert.equal(t.status().motion,"停止");
   assert.equal(t.status().limit,20);
   assert.equal(t.status().telemetry.距離,15.25);
   assert.deepEqual(t.status().telemetry.ライン,[0,0,1,0,0]);
   assert.ok(await t.command({命令:"操縦",左輪推力:25/100,右輪推力:25/100,操縦秒数:1.95}));
   for(let i=0;i<30 && t.status().motion!=="前進";i++) await wait(10);
   assert.equal(t.status().motion,"前進");
   assert.ok(await t.command({命令:"停止"}));
   for(let i=0;i<30 && t.status().motion!=="停止";i++) await wait(10);
   assert.equal(t.status().motion,"停止");
 } finally {t.close();}
 await wait(350);
 const next=await openTransport(pair,cfg);
 try { assert.equal(next.status().program,"same"); } finally {next.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
        async def watch():
            while True:
                self.state.tick()
                if not self.state.preparing:
                    self.state.publish(b"\xff\xd8test\xff\xd9")
                await asyncio.sleep(.02)

        task = asyncio.create_task(watch())
        try:
            process = await asyncio.create_subprocess_exec("node", "-e", js, ROOT, self.pc, str(self.port),
                                                           stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
            try:
                out, err = await asyncio.wait_for(process.communicate(), 15)
                self.assertEqual(process.returncode, 0, (out, err))
            finally:
                if process.returncode is None:
                    process.kill()
                    await process.wait()
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
        self.assertEqual(Programs(self.cert).source(), source)
        self.assertEqual(self.stages.count("program verified"), 1)
        self.assertEqual(self.stages.count("program confirmed"), 1)
        self.assertLess(self.stages.index("video authenticated"), self.stages.index("program confirmed"))
