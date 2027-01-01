"""専用テスト証明書で、接続時の自動転送から試用・映像確認・復旧までを検査する。"""
import asyncio
import base64
import json
import shutil
import signal
import ssl
import subprocess
import sys
import time
import unittest
from pathlib import Path

from test_program import Fixture, SOURCE, TOKEN, ROOT
from device_bundle import program_paths, programs, runtime_source
from direct_program import digest
from direct_runtime import FORMAT, Runtime, packed, signed_message
from piecar_control import Control, MockMotor, Reading
from robo_protocol import MAX_LINE, PROTOCOL, VERSION, encode
from serve import Session, handler


class Installed(Fixture):
    def setUp(self):
        super().setUp()
        self.base = self.pi / "factory"
        self.base.mkdir()
        for name, body in programs().items():
            (self.base / name).write_bytes(body)
        self.runtime = Runtime(self.cert, self.base)
        self.files = {name: (self.base / name).read_text(encoding="utf-8") for name in self.runtime.names}
        self.files["piecar_sensors.py"] += "\n# 検証用の版\n"

    def sign_files(self, files, nonce="0" * 64, app=digest(SOURCE)):
        raw = packed(files)
        parts = {name: "f" * 64 for name in json.loads(self.files["commands.json"])}
        info = dict(bootstrap=self.runtime.bootstrap, current=self.runtime.sha, runtime=digest(raw),
                    nonce=nonce, app=app, parts=parts)
        message = self.pc / "message"
        message.write_bytes(signed_message(self.store.device, info))
        sig = subprocess.run(["openssl", "pkeyutl", "-sign", "-inkey", self.pc / "piecar-wifi-signing.pem",
                              "-rawin", "-in", message], capture_output=True, check=True).stdout
        info["sig"] = base64.b64encode(sig).decode("ascii")
        return info, raw


class RuntimeTests(Installed, unittest.TestCase):
    def test_deployed_sources_keep_code_lines_assets_and_bootstrap_identical(self):
        from direct_runtime import BOOTSTRAP, MAX_BYTES
        original = {p.name: p.read_text(encoding="utf-8") for p in program_paths()}
        files = {k: v.decode("utf-8") for k, v in programs().items()}
        for name in (*BOOTSTRAP, "assets.json"):
            self.assertEqual(files[name], original[name], name)
        self.assertEqual(json.loads(files["commands.json"]), json.loads(original["commands.json"]))
        self.assertEqual(runtime_source("commands.json", '{ "説明" : "a b" }'), '{"説明":"a b"}')
        tricky = 'a = 1\nb = 2\ns = "  # 保存"  # 保存\nc = 3  # 説明\n'
        self.assertEqual(runtime_source("test.py", tricky), tricky.replace('  # 説明', ''))
        drivers = {name: files[name] for name in self.runtime.names}
        self.assertLessEqual(len(packed(drivers)), MAX_BYTES)
        for name, body in drivers.items():
            if not name.endswith(".py"):
                continue
            self.assertEqual(original[name].count("\n"), body.count("\n"), name)
            # 配布時に行頭の幅だけが変わる。列位置だけをそろえ、行番号・定数・実行コードを比較。
            import ast
            def compiled(source):
                tree = ast.parse(source, filename=name)
                for node in ast.walk(tree):
                    if hasattr(node, "col_offset"):
                        node.col_offset = 0
                    if getattr(node, "end_col_offset", None) is not None:
                        node.end_col_offset = 0
                return compile(tree, name, "exec")
            self.assertEqual(compiled(original[name]), compiled(body), name)
        for text in ('x = """\n# 保存\n"""\n', "# Copyright notice\n\n# 著作権者\n",
                     "a = 1\nb = 2\n# SPDX-License-Identifier: MIT\n"):
            self.assertEqual(runtime_source("test.py", text), text)
        self.assertEqual(runtime_source("test.py", "if a:\n    if b:\n        f('  x')\n    g()\n"),
                         "if a:\n if b:\n  f('  x')\n g()\n")

    def test_signed_trial_single_use_and_commit_across_processes(self):
        info, raw = self.sign_files(self.files)
        self.runtime.stage(info, raw, self.store)
        pending = Runtime(self.cert, self.base)
        with pending.installed():
            self.assertTrue(pending.trial)
            self.assertEqual(pending.sha, digest(raw))
            self.assertEqual((Path(sys.path[0]) / "piecar_sensors.py").read_text(encoding="utf-8"),
                             self.files["piecar_sensors.py"])
            self.assertFalse((Path(sys.path[0]) / "direct_program.py").exists())
            self.assertNotEqual(pending.programs().state, self.store.state)
            reboot = Runtime(self.cert, self.base)
            self.assertIsNone(reboot.select())
            self.assertEqual(reboot.sha, self.runtime.factory)
            with self.assertRaises(ValueError):
                pending.confirm("f" * 64)
            pending.confirm(digest(SOURCE))
        stable = Runtime(self.cert, self.base)
        self.assertEqual(stable.select(), self.files)
        self.assertFalse(stable.trial)
        self.assertEqual(stable.sha, info["runtime"])
        self.runtime = stable
        candidate = {**self.files, "piecar_motor.py": self.files["piecar_motor.py"] + "\n"}
        info2, data = self.sign_files(candidate)
        stable.stage(info2, data, stable.programs())
        second = Runtime(self.cert, self.base)
        self.assertEqual(second.select(), candidate)
        self.assertNotEqual(second.programs().state, stable.programs().state)
        self.assertEqual(Runtime(self.cert, self.base).select(), self.files)
        # 新しい SD の配布物は、上書き前の無線版より優先。
        (self.base / "commands.json").write_bytes((self.base / "commands.json").read_bytes() + b"\n")
        self.assertIsNone(Runtime(self.cert, self.base).select())

    def test_launcher_replaces_main_receiver_and_radio_then_recovers_in_new_process(self):
        # 仮の車体メインを別プロセスで起動。無線・GPIO には触れない。
        code = """
import runpy, sys
from pathlib import Path
from types import SimpleNamespace
launch = runpy.run_path("start-direct.py")["launch"]
launch(SimpleNamespace(cert=Path(sys.argv[1]), managed_radio=True, drive=True))
"""
        def launch():
            return subprocess.run([sys.executable, "-B", "-X", "utf8", "-c", code, str(self.cert)],
                                  cwd=self.base, timeout=20, capture_output=True)

        main = """
from pathlib import Path
from direct_radio import version
from update import exchange
def start_radio(args):
    assert (args.install_dir / 'direct-ip.sh').is_file()
    assert Path(__file__).parent != args.install_dir
    assert version == 'radio' and exchange.__doc__ == 'receiver'
    print("main + radio + receiver")
    if args.runtime.trial:
        args.runtime.confirm(args.runtime.trial["info"]["app"])
"""
        stable = {**self.files, "core.py": main, "update.py": "async def exchange(*args): 'receiver'\n",
                  "direct_radio.py": "version='radio'\ndef mark(stage): pass\n"}
        self.runtime.stage(*self.sign_files(stable), self.store)
        first = launch()
        self.assertEqual(first.returncode, 0, first.stderr)
        self.assertIn(b"main + radio + receiver", first.stdout)
        for name, failure in (("core.py", "raise RuntimeError('failed main')\n"),
                              ("update.py", "raise RuntimeError('failed receiver')\n"),
                              ("direct_radio.py", "raise RuntimeError('failed radio')\n"),
                              ("core.py", "def start_radio(args): pass\n")):
            with self.subTest(name=name, failure=failure):
                self.runtime = Runtime(self.cert, self.base)
                self.assertEqual(self.runtime.select(), stable)
                self.runtime.stage(*self.sign_files({**stable, name: failure}), self.runtime.programs())
                self.assertNotEqual(launch().returncode, 0)
                recovered = launch()
                self.assertEqual(recovered.returncode, 0, recovered.stderr)
                self.assertIn(b"main + radio + receiver", recovered.stdout)
                self.assertEqual(Runtime(self.cert, self.base).select(), stable)

    @unittest.skipUnless(hasattr(signal, "alarm"), "車体 Linux の起動監視")
    def test_import_stall_expires_outside_event_loop_and_next_process_uses_factory(self):
        candidate = {**self.files, "core.py": "import time\ntime.sleep(8)\n"}
        self.runtime.stage(*self.sign_files(candidate), self.store)
        code = """
import runpy, sys, tempfile
from pathlib import Path
from types import SimpleNamespace
tempfile.tempdir = str(Path.cwd().parent)
launch = runpy.run_path("start-direct.py")["launch"]
launch.__globals__["TRIAL_ALARM"] = 1
launch(SimpleNamespace(cert=Path(sys.argv[1]), managed_radio=True, drive=True))
"""
        stopped = subprocess.run([sys.executable, "-B", "-c", code, str(self.cert)],
                                 cwd=self.base, capture_output=True, timeout=5)
        self.assertEqual(stopped.returncode, -signal.SIGALRM, stopped.stderr)
        recovered = Runtime(self.cert, self.base)
        self.assertIsNone(recovered.select())
        self.assertEqual(recovered.sha, self.runtime.factory)

    def test_signature_and_exact_files_checked_before_activation(self):
        info, raw = self.sign_files(self.files)
        for changed, data in [(dict(info, app="e" * 64), raw), (info, raw + b" "),
                              self.sign_files(dict(self.files, **{"../boot": "x"})),
                              self.sign_files(dict(self.files, **{"direct_runtime.py": "x"})),
                              self.sign_files(dict(self.files, **{"start-direct.py": "x"})),
                              self.sign_files(dict(self.files, **{"runtime.json": "{}"})),
                              self.sign_files(dict(self.files, **{"robo_assets.py": "pass"})),
                              self.sign_files(dict(self.files, **{"assets.json": "{}"})),
                              self.sign_files(dict(self.files, **{"piecar_motor.py": "??\n"}))]:
            with self.assertRaises((ValueError, SyntaxError, subprocess.CalledProcessError)):
                self.runtime.stage(changed, data, self.store)
            self.assertFalse(self.runtime.path.exists())
        self.runtime.stage(info, raw, self.store)
        saved = json.loads(self.runtime.path.read_bytes())
        saved["pending"]["data"] = base64.b64encode(raw + b" ").decode("ascii")
        self.runtime.path.write_bytes(packed(saved))
        with self.runtime.installed():
            self.assertEqual(self.runtime.sha, self.runtime.factory)
            self.assertTrue(self.runtime.recovered)
            self.assertFalse(self.runtime.trial)


class Connection(Installed, unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.use_realtime_loop()
        self.motor = MockMotor()
        self.session = Session(Control(self.motor, lambda: Reading(42, "00000", 5, 2450)))
        self.session.runtime = self.runtime
        self.stages = []
        self.second = "B" * 43
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(self.cert, self.key)
        self.server = await asyncio.start_server(
            handler(self.session, TOKEN, self.stages.append, lambda: self.session.runtime.programs(),
                    second={"照合値": digest(self.second.encode())}), "127.0.0.1", 0, ssl=tls, limit=MAX_LINE)
        self.port = self.server.sockets[0].getsockname()[1]
        self.addAsyncCleanup(self.shutdown)

    async def shutdown(self):
        self.server.close()
        await self.server.wait_closed()
        for _ in range(100):
            if self.stages.count("control authenticated") == self.stages.count("control closed"):
                break
            await asyncio.sleep(.02)
        self.assertEqual(self.stages.count("control authenticated"), self.stages.count("control closed"))
        self.assertEqual(self.motor.motion, (0, 0))

    async def hello(self, token=TOKEN):
        tls = ssl.create_default_context(cafile=str(self.cert))
        reader, writer = await asyncio.open_connection("127.0.0.1", self.port, ssl=tls,
                                                       server_hostname="aidiy-piecar")
        writer.write(encode(dict(role="control", token=token, protocol=PROTOCOL, version=VERSION, sync=FORMAT)))
        return reader, writer, json.loads(await asyncio.wait_for(reader.readline(), 3))

    async def test_pc_b_and_wrong_nonce_are_rejected(self):
        _, writer, response = await self.hello(self.second)
        self.assertEqual(response, {"error": "sync"})
        writer.close()
        await writer.wait_closed()
        reader, writer, response = await self.hello()
        info, raw = self.sign_files(self.files)
        self.assertNotEqual(response["nonce"], info["nonce"])
        writer.write(encode(dict(proof=info, program=None, size=len(raw))))
        self.assertEqual(json.loads(await reader.readline()), {"error": "sync"})
        writer.close()
        await writer.wait_closed()
        self.assertFalse(self.runtime.path.exists())
        self.assertFalse(self.runtime.restart.is_set())

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_windows_client_updates_without_staging_reconnects_once_and_uses_confirmed_app(self):
        # 旧ドライバー・旧アプリを実車の代わりに用意し、PC の送信予約ファイルは作らない。
        for name in ("core.py", "update.py", "direct_radio.py", "piecar_sensors.py"):
            (self.base / name).write_text(self.files[name] + "\n# 旧版\n", encoding="utf-8")
        self.runtime = self.session.runtime = Runtime(self.cert, self.base)
        old = SOURCE + b"\n# old\n"
        self.store.confirm(self.store.stage(self.sign(old, 3), old))
        # SD の確定保存が通信期限 (750 ms) を越えても、停止中の通信と観測は続く。
        commits = []
        async def watch():
            while True:
                self.session.tick()
                self.assertEqual(self.motor.motion, (0, 0))
                if not self.session.preparing:
                    self.session.publish(b"\xff\xd8test\xff\xd9")
                if (self.session.runtime is self.runtime and self.runtime.restart.is_set()
                        and "control closed" in self.stages):
                    def restart():
                        rt = Runtime(self.cert, self.base)
                        return rt, rt.select()

                    rt, files = await asyncio.to_thread(restart)
                    self.assertIsNotNone(files, "更新後の制御プログラムを選択できませんでした")
                    self.assertEqual(files["piecar_sensors.py"], self.files["piecar_sensors.py"].split("\n# 検証用")[0])
                    for name in self.runtime.names - {"piecar_sensors.py"}:
                        self.assertEqual(files[name], self.files[name], name)
                    self.assertTrue(rt.trial)
                    save = rt.confirm

                    def slow_confirm(sha):
                        before = self.session.received
                        time.sleep(1.05)
                        commits.append((self.session.trial, self.session.received > before))
                        save(sha)

                    rt.confirm = slow_confirm
                    self.session.runtime = rt
                await asyncio.sleep(.02)

        js = r"""
const assert=require("node:assert/strict"),fs=require("node:fs"),events=require("node:events");
const {latest}=require(process.argv[1]+"/program.cjs");
const {connectRegistered,openTransport}=require(process.argv[1]+"/transport.cjs");
const dir=process.argv[2],wait=ms=>new Promise(r=>setTimeout(r,ms));
const pair={remote:"127.0.0.1",local:"127.0.0.1"};
(async()=>{
 const ca=fs.readFileSync(dir+"/piecar-wifi-cert.pem");
 const cfg={ca,token:"a".repeat(43),port:Number(process.argv[3]),latest:await latest(ca,dir)};
 assert.ok(cfg.latest);
 const stages=[],job={abort:new AbortController()};
 const eventsSeen=[];
 cfg.trace={step:name=>eventsSeen.push(name),reset:()=>{}};
 cfg.connectionLog=cfg.trace.step;
 let searches=0,retired=0;
 // 実機と同じ再接続待ちを使い、模擬車体の旧プロセスへ接続しない。
 const t=await connectRegistered(job,cfg,msg=>stages.push(msg),()=>job.abort.abort(),{
   link:async()=>{
     searches++;
     const child=Object.assign(new events.EventEmitter(),{exitCode:null,signalCode:null});
     return {pair,child,close(){retired++;child.emit("exit");}};
   }
 });
 try {
   assert.equal(searches,2);
   assert.equal(retired,1);
   assert.ok(stages.some(m=>m.includes("自動で再接続")));
   assert.equal(t.status().program,"testing");
   assert.equal(t.status().runtimeHash,cfg.latest.runtime.slice(0,8));
   for(let i=0;i<150 && t.status().program!=="updated";i++){
     const frame=t.frame(0); if(frame) t.acknowledge(frame.id);
     await wait(20);
   }
   assert.equal(t.status().program,"updated");
   assert.equal(t.status().motion,"停止");
   const logs=await t.getLogs();
   const confirmed=logs.filter(row=>row.イベント==="更新確定");
   assert.equal(confirmed.length,1);
   assert.ok(confirmed[0].確定処理ms>=1000);
   const expected=["制御接続","映像表示","更新確定確認"];
   assert.deepEqual(eventsSeen.filter(name=>expected.includes(name)),expected);
   assert.ok(logs.some(row=>row.イベント==="接続初期化"));
   assert.equal(t.status().motion,"停止");
 } finally {t.close();}
 await wait(450);
 const next=await openTransport(pair,cfg);
 try {assert.equal(next.status().program,"same");} finally {next.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
        watcher = asyncio.create_task(watch())
        proc = await asyncio.create_subprocess_exec("node", "-e", js, ROOT, self.pc, str(self.port),
                                                    stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        try:
            _, error = await asyncio.wait_for(proc.communicate(), 22)
            if watcher.done():
                watcher.result()
            self.assertEqual(proc.returncode, 0, error.decode("utf-8", "replace"))
        finally:
            watcher.cancel()
            await asyncio.gather(watcher, return_exceptions=True)
            if proc.returncode is None:
                proc.kill()
                await proc.wait()
        self.assertEqual(commits, [(True, True)])
        self.assertEqual(self.stages.count("runtime confirmed"), 1)
        self.assertEqual(self.stages.count("program confirmed"), 1)
        self.assertEqual(self.stages.count("program verified"), 1)
        self.assertLess(self.stages.index("video authenticated"), self.stages.index("runtime confirmed"))
        self.assertEqual(self.session.runtime.programs().source(), SOURCE)
        self.assertEqual(self.store.source(), old)
