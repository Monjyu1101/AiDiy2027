"""Windows clone path budget and short Codex snapshot aliases.

Run: python -m unittest discover -s scripts/checks -p test_repository_paths.py
"""
import json
from functools import lru_cache
from pathlib import Path, PurePosixPath
import re
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
# Leave 79 UTF-16 code units for the checkout root and separator under MAX_PATH.
MAX_RELATIVE_PATH = 180
MAX_FILENAME = 70


@lru_cache(maxsize=2)
def index_paths(include_others=False):
    git = ["git"]
    if not (ROOT / ".git").exists():
        if not (ROOT / ".git_local" / "index").is_file():
            raise unittest.SkipTest("Git管理情報のない配布ツリーではcheckout一覧を検証できない")
        git += ["--git-dir=.git_local", "--work-tree=."]
    args = ["ls-files", "--cached", "-z"]
    if include_others:
        args += ["--others", "--exclude-standard"]
    args += ["--", ".", ":(exclude).git_local", ":(exclude).aidiy_backup"]
    result = subprocess.check_output(git + args, cwd=ROOT).decode("utf-8")
    return {p for p in result.split("\0") if p}


class RepositoryPathTests(unittest.TestCase):
    def test_default_windows_clone_location(self):
        # 48 UTF-16 units for the location, plus a separator, leave 210 for a path.
        # Read the index even if checkout failed and a tracked file is missing.
        paths = index_paths()
        oversized = sorted(
            path for path in paths if len(path.encode("utf-16-le")) // 2 > 210
        )
        self.assertEqual(oversized, [], "Tracked paths must fit a standard Windows checkout")

    def test_checkout_paths_fit_windows_budget(self):
        # checkout に失敗すると対象のファイルは存在しない。改めて存在を確認しない。
        oversized = sorted(p for p in index_paths(True)
                           if len(p.encode("utf-16-le")) // 2 > MAX_RELATIVE_PATH)
        self.assertEqual(oversized, [], "Shorten paths instead of relying on long-path mode")

    def test_filenames_fit_target(self):
        oversized = sorted(p for p in index_paths(True)
                           if len(PurePosixPath(p).name.encode("utf-16-le")) // 2 > MAX_FILENAME)
        self.assertEqual(oversized, [], "Keep individual filenames within 70 characters")

    def test_snapshot_paths_are_case_insensitively_unique(self):
        seen = {}
        for path in sorted(index_paths(True)):
            key = path.casefold()
            if not key.endswith(".snap"):
                continue
            self.assertNotIn(key, seen, f"Windows snapshot collision: {path}")
            seen[key] = path

    def test_strict_checks_detect_index_entries_not_checked_out(self):
        # 一時Gitのインデックスだけへ追加し、Windowsで展開されなかった状態を再現する。
        long_path = "/".join(["a" * 65, "b" * 65, "c" * 60, "test.txt"])
        long_name = "name/" + "d" * 70 + ".txt"
        paths = [long_path, long_name, "snapshots/Example.snap", "snapshots/example.SNAP"]
        with TemporaryDirectory() as tmp:
            cwd = Path(tmp)
            subprocess.run(["git", "init", "--quiet"], cwd=cwd, check=True)
            blob = subprocess.check_output(["git", "hash-object", "-w", "--stdin"], cwd=cwd, input=b"").decode().strip()
            entries = "".join(f"100644 {blob}\t{p}\n" for p in paths).encode()
            subprocess.run(["git", "-c", "core.ignorecase=false", "update-index", "--index-info"],
                           cwd=cwd, input=entries, check=True)
            self.assertTrue(all(not (cwd / p).exists() for p in paths))
            index_paths.cache_clear()
            try:
                with patch(f"{__name__}.ROOT", cwd):
                    self.assertEqual(index_paths(), set(paths))
                    self.test_default_windows_clone_location()
                    with self.assertRaisesRegex(AssertionError, "Shorten paths"):
                        self.test_checkout_paths_fit_windows_budget()
                    with self.assertRaisesRegex(AssertionError, "Keep individual filenames"):
                        self.test_filenames_fit_target()
                    with self.assertRaisesRegex(AssertionError, "Windows snapshot collision"):
                        self.test_snapshot_paths_are_case_insensitively_unique()
            finally:
                index_paths.cache_clear()

    def test_aliases_preserve_unsuffixed_names_and_windows_branch(self):
        # These 31 assertions had no @suffix variants before the rename.
        aliases = json.loads(Path(__file__).with_name("codex_snapshot_aliases.json").read_text(encoding="utf-8"))
        for entry in aliases:
            with self.subTest(alias=entry["alias"]):
                snap = ROOT / entry["snapshot"]
                self.assertEqual(list(snap.parent.glob(entry["alias"] + "@*.snap")), [])
                source = (ROOT / entry["source"]).read_text(encoding="utf-8")
                self.assertNotRegex(source, r"(?:set_snapshot_suffix|snapshot_suffix\s*=>)")
                # Scope changes only the filename prefix; do not clear inherited settings.
                self.assertRegex(source, (
                    r"with_settings!\(\{prepend_module_to_snapshot => false\}, \{\s*"
                    r'(?:insta::)?assert_snapshot!\(\s*"' + re.escape(entry["alias"]) + r'"'
                ))
        source = (ROOT / "command_codex/codex-rs/tui/src/external_agent_config_migration/mod.rs").read_text(encoding="utf-8")
        self.assertRegex(source, (
            r"#\[cfg\(windows\)\]\s*insta::with_settings!\("
            r"\{prepend_module_to_snapshot => false\}, \{\s*"
            r'assert_snapshot!\(\s*"customize_windows"'
        ))
        self.assertRegex(source, (
            r"#\[cfg\(not\(windows\)\)\]\s*insta::with_settings!\("
            r"\{prepend_module_to_snapshot => false\}, \{\s*"
            r'assert_snapshot!\("external_agent_config_migration_customize_action"'
        ))

    def test_snapshot_manifest_covers_all_files_and_preserves_suffixes(self):
        entries = json.loads(Path(__file__).with_name("codex_snapshot_renames.json").read_text(encoding="utf-8"))
        seen = set()
        for entry in entries:
            with self.subTest(path=entry["new"]):
                key = entry["new"].casefold()
                self.assertNotIn(key, seen)
                seen.add(key)
                self.assertTrue((ROOT / entry["new"]).is_file())
                old_suffix = Path(entry["old"]).stem.partition("@")[2]
                new_suffix = Path(entry["new"]).stem.partition("@")[2]
                self.assertEqual(old_suffix, new_suffix)
                if entry["old"].endswith("__snapshots.snap"):
                    snap = ROOT / entry["new"]
                    source = snap.read_text(encoding="utf-8").splitlines()[1].removeprefix("source: ")
                    rust = (ROOT / "command_codex/codex-rs" / source).read_text(encoding="utf-8")
                    self.assertIn(f'assert_snapshot!("{snap.stem}",', rust)
        actual = {p.relative_to(ROOT).as_posix().casefold()
                  for p in (ROOT / "command_codex/codex-rs").rglob("*.snap")}
        self.assertEqual(seen, actual)

    def test_snapshot_aliases_match_assertions_and_sources(self):
        aliases = json.loads(Path(__file__).with_name("codex_snapshot_aliases.json").read_text(encoding="utf-8"))
        seen = set()
        for entry in aliases:
            with self.subTest(alias=entry["alias"]):
                snap = ROOT / entry["snapshot"]
                self.assertNotIn(entry["snapshot"], seen)
                seen.add(entry["snapshot"])
                self.assertEqual(snap.name, entry["alias"] + ".snap")
                self.assertLessEqual(len(snap.name), 70)
                self.assertIn(
                    "source: " + entry["source"].removeprefix("command_codex/codex-rs/"),
                    snap.read_text(encoding="utf-8"),
                )
                source = (ROOT / entry["source"]).read_text(encoding="utf-8")
                self.assertRegex(source, r"with_settings!\(\{prepend_module_to_snapshot => false\}")
                self.assertEqual(len(re.findall(
                    r'assert_snapshot!\(\s*"' + re.escape(entry["alias"]) + r'"\s*,', source
                )), 1)


if __name__ == "__main__":
    unittest.main()
