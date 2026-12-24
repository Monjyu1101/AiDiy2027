"""配布 FAT32 の内容だけで共通プロトコルと機器ごとの変換が動くことを確認する。"""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from hashlib import sha256
from pyfatfs.PyFatFS import PyFatFS

DIRECT = Path(__file__).resolve().parents[1]


class DirectDataImage(unittest.TestCase):
    def test_output_path_does_not_change_image_format(self):
        with tempfile.TemporaryDirectory() as tmp:
            image = Path(tmp) / "test.img"
            result = subprocess.run([sys.executable, "-B", "-X", "utf8", str(DIRECT / "_build.py"),
                                     "--aidiy", tmp, "--output", str(image)],
                                    capture_output=True, encoding="utf-8")
            self.assertEqual(result.returncode, 2)
            self.assertIn("--fat32", result.stderr)
            self.assertFalse(image.exists())

    def test_independent_payload(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            bt = root / "piecar-fat32.img"
            bt.write_bytes(b"BT fixture")
            image = root / "piecar-direct-fat32.img"
            def run(*args):
                return subprocess.run([sys.executable, "-B", "-X", "utf8", str(DIRECT / "_build.py"),
                                       "--fat32", "--output", str(image), *args], capture_output=True, encoding="utf-8", check=True)
            run()
            digest = sha256(image.read_bytes()).hexdigest()
            run("--check")
            run()
            self.assertEqual(sha256(image.read_bytes()).hexdigest(), digest)
            self.assertEqual(bt.read_bytes(), b"BT fixture")
            payload = root / "flat"
            payload.mkdir()
            with PyFatFS(str(image), read_only=True) as fs:
                self.assertEqual(fs.listdir("/"), ["PIECAR-DIRECT"])
                for name in fs.listdir("/PIECAR-DIRECT"):
                    self.assertNotIn("ble", name)
                    (payload / name).write_bytes(fs.readbytes("/PIECAR-DIRECT/" + name))
            for script in ("pair-p2p.sh", "direct-ip.sh"):
                self.assertNotIn(b"\r", (payload / script).read_bytes())
            result = subprocess.run([sys.executable, "-B", "-X", "utf8", str(payload / "serve.py"), "--help"],
                                    capture_output=True, encoding="utf-8", check=True)
            self.assertIn("--interface", result.stdout)
            startup = subprocess.run([sys.executable, "-B", "-X", "utf8", str(payload / "start-direct.py"), "--help"],
                                     capture_output=True, encoding="utf-8", check=True)
            self.assertIn("--radio", startup.stdout)
            self.assertIn("--group-interface", startup.stdout)
            manifest = json.loads((payload / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual((manifest["protocol"], manifest["version"]), ("aidiy.robo", "0.10.0"))
            # 展開したファイルだけを読み込み、GPIO を使わずに全機器の翻訳を初期検査する。
            check = """
import asyncio, sys
sys.path.insert(0, ".")
from serve import Worker, factory_source, PROTOCOL, VERSION

async def verify():
    worker = Worker()
    try:
        await worker.start(factory_source())
        print(PROTOCOL, VERSION)
    finally:
        await worker.close()

asyncio.run(verify())
"""
            result = subprocess.run([sys.executable, "-I", "-B", "-X", "utf8", "-c", check], cwd=payload,
                                    capture_output=True, encoding="utf-8", timeout=15)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.strip(), "aidiy.robo 0.10.0")
