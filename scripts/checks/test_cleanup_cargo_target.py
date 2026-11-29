# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

"""全体 cleanup が Cargo.toml と同じ階層の target/ だけを削除することを確認する。"""

import contextlib
import importlib.util
import io
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load(name, relative):
    spec = importlib.util.spec_from_file_location(name, ROOT / relative)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def touch(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"x")


class CargoTargetCleanupTests(unittest.TestCase):
    def setUp(self):
        self.cleanup = load("aidiy_test_root_cleanup_cargo", "_cleanup.py")
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        self.base = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()

    def test_only_cargo_workspace_targets_are_removed(self):
        touch(self.base / "command_codex/codex-rs/Cargo.toml")
        touch(self.base / "command_codex/codex-rs/target/debug/deps/a.rlib")
        touch(self.base / "other/Cargo.toml")
        touch(self.base / "other/target/release/b.exe")
        # Cargo.toml のない target、依存フォルダ内の target は残す。
        touch(self.base / "frontend_web/src/target/keep.ts")
        touch(self.base / "frontend_web/node_modules/pkg/Cargo.toml")
        touch(self.base / "frontend_web/node_modules/pkg/target/keep.bin")
        touch(self.base / ".git/Cargo.toml")
        touch(self.base / ".git/target/keep")

        found = self.cleanup.find_cargo_target_directories(self.base)
        self.assertEqual(found, sorted([
            self.base / "command_codex/codex-rs/target",
            self.base / "other/target",
        ]))
        self.assertTrue(self.cleanup.cleanup_cargo_target_directories(self.base))
        self.assertFalse((self.base / "command_codex/codex-rs/target").exists())
        self.assertFalse((self.base / "other/target").exists())
        self.assertTrue((self.base / "command_codex/codex-rs/Cargo.toml").exists())
        self.assertTrue((self.base / "frontend_web/src/target/keep.ts").exists())
        self.assertTrue((self.base / "frontend_web/node_modules/pkg/target/keep.bin").exists())
        self.assertTrue((self.base / ".git/target/keep").exists())

    def test_no_targets_is_success(self):
        self.assertTrue(self.cleanup.cleanup_cargo_target_directories(self.base))


if __name__ == "__main__":
    unittest.main()
