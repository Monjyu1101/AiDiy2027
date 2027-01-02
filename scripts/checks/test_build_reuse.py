"""The setup and build paths use the same source filter."""
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from _build_reuse import BuildReuse
from _setup_node_reuse import SetupReuse


class SharedChangeCheck(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.source = root / "source"
        self.source.mkdir()
        self.project = self.source / "package.json"
        self.project.write_text("{}")
        self.lock = self.source / "package-lock.json"
        self.lock.write_text("initial lock")
        self.obj = root / "dist" / "application.bin"
        self.obj.parent.mkdir()
        self.record = root / "build.json"
        node = root / "node"
        node.write_text("fixture tool")
        self.enterContext(patch("shutil.which", return_value=str(node)))
        self.enterContext(patch.object(os, "environ", {**os.environ, "AIDIY_FORCE_BUILD":"", "AIDIY_SETUP_FORCE_NODE":""}))
        self.build = BuildReuse(self.record, sources=(self.source, self.lock), outputs=(self.obj,))
        self.setup = SetupReuse(root, sources=(self.source, self.lock), required_packages=False, outputs=(self.obj,))
        self.setup.stamp.parent.mkdir()

    def complete(self):
        self.setup.begin()
        self.build.begin()
        self.obj.write_bytes(b"valid")
        self.setup.save()
        self.build.save()
        self.assertTrue(self.setup.ready())
        self.assertTrue(self.build.ready())

    def test_lock_contents_mtime_removal_and_scratch_do_not_invalidate(self):
        self.complete()
        self.lock.write_text('completely different and not valid JSON')
        later = self.obj.stat().st_mtime_ns + 10_000_000_000
        os.utime(self.lock, ns=(later, later))
        tmp = self.source / "Temp"
        tmp.mkdir()
        (tmp / "later.txt").write_text("temporary file")
        self.assertTrue(self.setup.ready())
        self.assertTrue(self.build.ready())
        self.lock.unlink()
        self.assertTrue(self.setup.ready())
        self.assertTrue(self.build.ready())
        self.project.write_text('{"dependencies":{}}')
        self.assertFalse(self.setup.ready())
        self.assertFalse(self.build.ready())

    def test_missing_old_or_interrupted_object_requires_build(self):
        self.complete()
        earlier = self.project.stat().st_mtime_ns - 1
        os.utime(self.obj, ns=(earlier, earlier))
        self.assertFalse(self.build.ready())
        self.complete()
        self.build.begin()
        self.assertFalse(self.build.ready())
        self.complete()
        with patch.object(os, "environ", {**os.environ, "AIDIY_FORCE_BUILD":"1"}):
            self.assertFalse(self.build.ready())
        self.obj.unlink()
        self.assertFalse(self.setup.ready())
        self.assertFalse(self.build.ready())
