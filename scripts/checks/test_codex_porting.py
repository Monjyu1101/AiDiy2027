# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""本家や設定の取得を行わず、Codex 移植時の比較・パッチ検査を再現する。"""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import tomllib
import unittest
from unittest.mock import patch

from command_codex.aidiy import check_source as source


class CodexPortingTests(unittest.TestCase):
    def test_patch_samples_match_this_workspace(self):
        folder = source.WORKSPACE.parent / "再移植パッチ例"
        manifest = tomllib.loads((source.WORKSPACE / "Cargo.toml").read_text(encoding="utf-8"))
        version = manifest["workspace"]["package"]["version"]
        expected = {path.name for path in folder.glob(f"*-{version}.patch")}
        self.assertTrue(expected, f"{version} 用の修正例がありません")
        output = subprocess.check_output(
            [sys.executable, "-B", "-X", "utf8", str(folder / "check_patches.py")], encoding="utf-8"
        )
        self.assertEqual({line.split()[1] for line in output.splitlines() if line.startswith("OK ")}, expected)

    def test_base_tag_must_point_to_the_recorded_commit(self):
        with patch.object(source, "git", return_value=b"a" * 40 + b"\n") as git:
            with self.assertRaisesRegex(ValueError, "コミットが基準と異なります"):
                source.upstream("example", "1.2.3", expected="b" * 40)
            git.assert_called_once_with("example", "rev-parse", "--verify", "refs/tags/rust-v1.2.3^{commit}")

    def test_snapshot_aliases_line_endings_and_deletions_before_staging(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            mapping = root / "scripts/checks/codex_snapshot_renames.json"
            mapping.parent.mkdir(parents=True)
            old = source.PREFIX + "long_name.snap"
            short = source.PREFIX + "short.snap"
            mapping.write_text(json.dumps([{"old": old, "new": short}]), encoding="utf-8")
            (root / short).parent.mkdir(parents=True)
            (root / short).write_bytes(b"fixture\r\n")
            paths = f"{short}\0{source.PREFIX}removed.rs\0".encode()
            expected = {"long_name.snap": source.blob_id(b"fixture\n")}
            with patch.object(source, "PROJECT", root), patch.object(source, "git", return_value=paths):
                self.assertEqual(source.local_files(expected), expected)
                with self.assertRaisesRegex(ValueError, "見本"):
                    source.local_files({})

    def test_locked_packages_and_merged_cargo_config(self):
        local = '[[package]]\nname="local"\nversion="1.2.3"\n'
        dependency = '[[package]]\nname="external"\nversion="4.5.6"\nsource="registry+example"\n'
        files = {
            "codex-rs/Cargo.toml": '[workspace.package]\nversion="1.2.3"\n',
            ".cargo/config.toml": '[env]\nSHARED="root"\nKEEP="yes"\n',
            "codex-rs/.cargo/config.toml": '[env]\nSHARED="workspace"\n',
            "codex-rs/Cargo.lock": local.replace("1.2.3", "0.0.0") + dependency,
        }
        with TemporaryDirectory() as temp:
            workspace = Path(temp) / "codex-rs"
            (workspace / ".cargo").mkdir(parents=True)
            (workspace.parent / "_build.py").write_text('DEFAULT_CLIENT_VERSION = "1.2.3"\n', encoding="utf-8")
            config = workspace / ".cargo/config.toml"
            config.write_text('[env]\nSHARED="workspace"\nKEEP="yes"\n', encoding="utf-8")
            lock = workspace / "Cargo.lock"

            def read(_repo, _commit, path):
                return files[path].encode()

            with patch.object(source, "WORKSPACE", workspace), patch.object(source, "source", read):
                lock.write_text(local + dependency, encoding="utf-8")
                source.check_cargo(workspace, "fixture", "1.2.3")
                lock.write_text(files["codex-rs/Cargo.lock"], encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "ローカル"):
                    source.check_cargo(workspace, "fixture", "1.2.3")
                lock.write_text(local + dependency.replace("4.5.6", "4.5.7"), encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "外部依存"):
                    source.check_cargo(workspace, "fixture", "1.2.3")
                config.write_text('[env]\nSHARED="workspace"\n', encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "Cargo 設定"):
                    source.check_cargo(workspace, "fixture", "1.2.3")


if __name__ == "__main__":
    unittest.main()
