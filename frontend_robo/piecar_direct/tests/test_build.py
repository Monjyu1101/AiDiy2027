"""Read back an isolated Direct data image and ensure the old BT file is untouched."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from hashlib import sha256
from pyfatfs.PyFatFS import PyFatFS

DIRECT = Path(__file__).resolve().parents[1]


class DirectDataImage(unittest.TestCase):
    def test_independent_payload(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            bt = root / "piecar-fat32.img"
            bt.write_bytes(b"BT fixture")
            image = root / "piecar-direct-fat32.img"
            def run(*args):
                return subprocess.run([sys.executable, "-B", str(DIRECT / "_build.py"),
                                       "--output", str(image), *args], capture_output=True, text=True, check=True)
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
            result = subprocess.run([sys.executable, "-B", str(payload / "serve.py"), "--help"],
                                    capture_output=True, text=True, check=True)
            self.assertIn("--interface", result.stdout)
            startup = subprocess.run([sys.executable, "-B", str(payload / "start-direct.py"), "--help"],
                                     capture_output=True, text=True, check=True)
            self.assertIn("--radio", startup.stdout)
            self.assertIn("--group-interface", startup.stdout)
