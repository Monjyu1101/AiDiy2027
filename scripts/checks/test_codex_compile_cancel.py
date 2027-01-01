# -*- coding: utf-8 -*-

# -------------------------------------------------------------------------
# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1".
# Commercial use requires prior written consent from all copyright holders.
# See LICENSE for full terms. Thank you for keeping the rules.
# https://github.com/monjyu1101/AiDiy2027
# -------------------------------------------------------------------------

"""aidiy_codex のビルド中止（_build.py --cancel / 全体 cleanup）。実プロセスは操作しない。"""

import contextlib
import importlib.util
import io
import json
import posixpath
import tempfile
import types
import unittest
from pathlib import Path, PurePosixPath, PureWindowsPath
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]


def load(name, relative):
    spec = importlib.util.spec_from_file_location(name, ROOT / relative)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


compile_module = load("aidiy_test_codex_compile", "command_codex/_build.py")
process_helper = load("aidiy_test_process_helper", "scripts/_cleanup_processes.py")


class CancelCompileTests(unittest.TestCase):
    def setUp(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        # 利用者のホームの状態ファイルには触れない。
        self.enterContext(patch.object(compile_module, "BUILD_DIR", folder))
        self.enterContext(patch.object(compile_module, "STATUS_FILE", folder / "aidiy_codex_compile.json"))
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        self.status_file = folder / "aidiy_codex_compile.json"

    def write(self, **values):
        self.status_file.write_text(json.dumps(values, ensure_ascii=False), encoding="utf-8")

    def read(self):
        return json.loads(self.status_file.read_text(encoding="utf-8"))

    def test_nothing_running_returns_true_without_touching_processes(self):
        for status in ({}, {"状態": "完了", "pid": 4321}, {"状態": "コンパイル中", "pid": 4321}):
            with self.subTest(status=status):
                self.write(**status)
                with patch.object(compile_module, "pid_alive", return_value=False), \
                        patch.object(compile_module, "load_process_helper", side_effect=AssertionError("must not stop")):
                    self.assertTrue(compile_module.cancel_compile())
                self.assertEqual(self.read(), status)

    def process(self, command, pid=4321):
        return {"ProcessId": pid, "CommandLine": command}

    def helper(self, processes, stop_matching):
        return types.SimpleNamespace(list_processes=lambda: processes, stop_matching=stop_matching,
                                     process_arguments=process_helper.process_arguments)

    def test_running_compile_is_stopped_and_marked_interrupted(self):
        self.write(状態="コンパイル中", pid=4321, 種類="release", 開始日時="2026-11-14T03:00:00+00:00")
        seen = {}

        def stop_matching(matches, info, error, label):
            seen.update({name: matches(process) for name, process in candidates.items()})
            return True

        candidates = {
            "own": self.process(r'"C:\Program Files\Python\python.exe" -X utf8 "C:\my repo\command_codex\_build.py" --yes'),
            "legacy": self.process(r'python.exe -X utf8 "c:/my repo/command_codex/_compile.py" --yes'),
            "other_pid": self.process(r'python.exe "C:\my repo\command_codex\_build.py"', pid=999),
            "other_legacy": self.process(r'python.exe C:\another\command_codex\_compile.py --yes'),
            "name_fragment": self.process(r'python.exe "C:\my repo\command_codex\unrelated_build.py"'),
            "not_python": self.process(r'notepad.exe "C:\my repo\command_codex\_build.py"'),
            "argument_only": self.process(r'python.exe -c "pass" "C:\my repo\command_codex\_build.py"'),
            "status_only": self.process(r'python.exe "C:\my repo\command_codex\_build.py" --status'),
            "unverified_relative": self.process(r'python.exe command_codex\_build.py --yes'),
        }
        helper = self.helper([candidates["legacy"]], stop_matching)
        with patch.object(compile_module, "pid_alive", return_value=True), \
                patch.object(compile_module, "IS_WINDOWS", True), \
                patch.object(compile_module, "CODEX_DIR", PureWindowsPath(r"C:\my repo\command_codex")), \
                patch.object(compile_module, "load_process_helper", return_value=helper):
            self.assertTrue(compile_module.cancel_compile())
        self.assertEqual(seen, {name: name in {"own", "legacy"} for name in candidates})
        status = self.read()
        self.assertEqual(status["状態"], "中断")
        self.assertEqual(status["pid"], 4321)
        self.assertEqual(status["種類"], "release")
        self.assertIn("終了日時", status)
        self.assertIn("クリーンアップ", status["メッセージ"])

    def test_relative_direct_invocation_requires_verified_working_directory(self):
        process = self.process(r"python.exe command_codex\_build.py --yes")
        parse = process_helper.process_arguments
        base = {"pid": 4321, "作業フォルダ": r"C:\AiDiy"}
        with patch.object(compile_module, "IS_WINDOWS", True), \
                patch.object(compile_module, "CODEX_DIR", PureWindowsPath(r"C:\AiDiy\command_codex")):
            self.assertTrue(compile_module.compile_worker_matches(process, base, parse))
            self.assertFalse(compile_module.compile_worker_matches(process, {**base, "作業フォルダ": r"C:\other"}, parse))

    def test_linux_proc_keeps_spaces_in_legacy_wrapper_and_reads_real_cwd(self):
        process = self.process("python3 -X utf8 /old wrapper path/_compile.py --yes")
        argv = b"/usr/bin/python3.13\0-X\0utf8\0command_codex/_compile.py\0--yes\0"
        # Windows でも /proc と作業フォルダは Linux のパス規則で照合する。
        read_cwd = Mock(return_value="/home/AiDiy Work")
        linux_os = Mock(wraps=compile_module.os, path=posixpath, readlink=read_cwd)
        with patch.object(compile_module.sys, "platform", "linux"), \
                patch.object(compile_module, "IS_WINDOWS", False), \
                patch.object(compile_module, "CODEX_DIR", PurePosixPath("/home/AiDiy Work/command_codex")), \
                patch.object(compile_module.Path, "read_bytes", return_value=argv) as read_argv, \
                patch.object(compile_module, "os", linux_os):
            self.assertTrue(compile_module.compile_worker_matches(process, {"pid": 4321}, process_helper.process_arguments))
        self.assertEqual(read_argv.call_count, 1)
        read_cwd.assert_called_once_with(Path("/proc/4321/cwd"))

    def test_running_unrelated_or_unverifiable_pid_is_not_cancelled_or_marked(self):
        self.write(状態="コンパイル中", pid=4321)
        stop = Mock(return_value=True)
        for processes in ([], [self.process("python /other/command_codex/_compile.py --yes")]):
            with self.subTest(processes=processes), patch.object(compile_module, "pid_alive", return_value=True), \
                    patch.object(compile_module, "load_process_helper", return_value=self.helper(processes, stop)):
                self.assertFalse(compile_module.cancel_compile())
                self.assertEqual(self.read(), {"状態": "コンパイル中", "pid": 4321})
        stop.assert_not_called()

    def test_failed_stop_keeps_running_status(self):
        self.write(状態="コンパイル中", pid=4321)
        worker = self.process(r"python.exe C:\AiDiy\command_codex\_build.py --yes")
        for helper in (self.helper([worker], lambda *args: False), None):
            with self.subTest(helper=helper):
                loader = {"return_value": helper} if helper else {"side_effect": OSError("missing helper")}
                with patch.object(compile_module, "pid_alive", return_value=True), \
                        patch.object(compile_module, "IS_WINDOWS", True), \
                        patch.object(compile_module, "CODEX_DIR", PureWindowsPath(r"C:\AiDiy\command_codex")), \
                        patch.object(compile_module, "load_process_helper", **loader):
                    self.assertFalse(compile_module.cancel_compile())
                self.assertEqual(self.read(), {"状態": "コンパイル中", "pid": 4321})

    def test_status_written_by_a_finished_compile_is_not_overwritten(self):
        self.write(状態="コンパイル中", pid=4321)

        def stop_matching(*args):
            # 中止処理の間に、ビルドが自分で完了を書いた場合。
            self.write(状態="完了", pid=4321)
            return True

        worker = self.process(r"python.exe C:\AiDiy\command_codex\_build.py --yes")
        with patch.object(compile_module, "pid_alive", return_value=True), \
                patch.object(compile_module, "IS_WINDOWS", True), \
                patch.object(compile_module, "CODEX_DIR", PureWindowsPath(r"C:\AiDiy\command_codex")), \
                patch.object(compile_module, "load_process_helper", return_value=self.helper([worker], stop_matching)):
            self.assertTrue(compile_module.cancel_compile())
        self.assertEqual(self.read(), {"状態": "完了", "pid": 4321})

    def test_cancel_option_exits_with_result(self):
        for result, code in ((True, 0), (False, 1)):
            with self.subTest(result=result), patch.object(compile_module, "cancel_compile", return_value=result) as cancel, \
                    patch("sys.argv", ["_build.py", "--cancel"]), self.assertRaises(SystemExit) as raised:
                compile_module.main()
            self.assertEqual(raised.exception.code, code)
            cancel.assert_called_once()


class RootCleanupTests(unittest.TestCase):
    def setUp(self):
        self.cleanup = load("aidiy_test_root_cleanup_codex", "_cleanup.py")
        module = Mock()
        module.process_tree_pids.return_value = set()
        for target, value in (("_load_folder_module", module), ("_load_folder_start_module", module)):
            self.enterContext(patch.object(self.cleanup, target, return_value=value))
        self.enterContext(patch.object(self.cleanup.time, "sleep"))
        self.enterContext(patch.object(self.cleanup._opencode_service, "stop_opencode_service"))
        self.enterContext(contextlib.redirect_stdout(io.StringIO()))

    def test_cleanup_cancels_running_compile_before_other_stops(self):
        codex = Mock()
        codex.cancel_compile.return_value = True
        with patch.object(self.cleanup, "_load_codex_compile_module", return_value=codex):
            self.assertTrue(self.cleanup.stop_all_services(keep_diag=False))
        codex.cancel_compile.assert_called_once_with()

    def test_cleanup_stops_when_compile_cannot_be_cancelled(self):
        codex = Mock()
        codex.cancel_compile.return_value = False
        with patch.object(self.cleanup, "_load_codex_compile_module", return_value=codex):
            with self.assertRaises(RuntimeError) as raised:
                self.cleanup.stop_all_services(keep_diag=False)
            self.assertIn("aidiy_codex のビルド", str(raised.exception))
            self.assertFalse(self.cleanup.stop_all_services(keep_diag=False, strict=False))



if __name__ == "__main__":
    unittest.main()
