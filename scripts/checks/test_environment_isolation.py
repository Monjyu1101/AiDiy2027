# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""試験の終了時に Windows の空文字の設定を失わないことを確認する。"""
import ast
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]


class EnvironmentIsolationTests(unittest.TestCase):
    def test_checks_do_not_restore_whole_process_environment(self):
        # patch.dict の復元は更新したキー以外も全消去し、空文字は Windows で消える。
        paths = set(ROOT.glob("scripts/checks/*.py"))
        for pattern in ("frontend_*", "backend_*", "command_*"):
            paths.update(ROOT.glob(f"{pattern}/checks/*.py"))
        paths.update(ROOT.glob("frontend_aide/*/checks/*.py"))
        paths.update(ROOT.glob("command_*/aidiy/*_test.py"))
        violations = []
        for path in sorted(paths):
            tree = ast.parse(path.read_text(encoding="utf-8-sig"), filename=str(path))
            for call in ast.walk(tree):
                if not isinstance(call, ast.Call) or not isinstance(call.func, ast.Attribute):
                    continue
                method = ast.unparse(call.func)
                if method.endswith("patch.dict") and call.args:
                    target = call.args[0]
                    name = target.value if isinstance(target, ast.Constant) else ast.unparse(target)
                    if name not in ("os.environ", "environ"):
                        continue
                elif method not in ("os.environ.clear", "os.environ.update"):
                    continue
                violations.append(f"{path.relative_to(ROOT)}:{call.lineno}")
        self.assertEqual(violations, [], "試験用辞書で os.environ を差し替えてください")

    def test_launcher_checks_preserve_empty_value_for_next_child(self):
        # Python の辞書に空文字が残っていても OS から消えている場合がある。
        # 実際にプロセスを起動して、次の試験から見える値を調べる。
        probe = """
import subprocess, sys, unittest
def check_child():
    subprocess.run([sys.executable, '-B', '-c',
        'import os; raise SystemExit(os.getenv("AIDIY_EMPTY_FIXTURE") != "")'],
        check=True)
check_child()
for name in sys.argv[1:]:
    suite = unittest.defaultTestLoader.loadTestsFromName(name)
    result = unittest.TextTestRunner().run(suite)
    if not result.wasSuccessful() or result.testsRun != 1 or result.skipped:
        raise SystemExit(1)
    check_child()
"""
        env = {k: os.environ[k] for k in ("SYSTEMROOT", "WINDIR", "COMSPEC", "PATH", "PATHEXT")
               if k in os.environ}
        with tempfile.TemporaryDirectory() as home:
            env.update(HOME=home, USERPROFILE=home, TEMP=home, TMP=home, AIDIY_EMPTY_FIXTURE="")
            subprocess.run([
                sys.executable, "-B", "-X", "utf8", "-c", probe,
                "scripts.checks.test_setup_path.PathTests.test_only_process_path_changes_and_home_is_never_read",
                "command_gemini.aidiy.setup_cleanup_test.SetupCleanupTest.test_auto_and_cancel_report_mode_without_changing_setup_result",
            ], cwd=ROOT, env=env, check=True, timeout=30, stdout=subprocess.DEVNULL,
               stderr=subprocess.DEVNULL)


if __name__ == "__main__":
    unittest.main()
