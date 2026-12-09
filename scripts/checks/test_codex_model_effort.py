"""Execute Codex's actual comma-effort parser without building the entire Rust workspace."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]


class CodexModelEffortTests(unittest.TestCase):
    def test_rust_parser(self):
        rustc = shutil.which("rustc")
        if not rustc:
            self.skipTest("rustc required")
        source = ROOT / "command_codex/codex-rs/cli/src/aidiy_model_effort.rs"
        with tempfile.TemporaryDirectory() as folder:
            harness = Path(folder) / "effort.rs"
            binary = Path(folder) / "effort.exe"
            harness.write_text(f'#[path = r"{source}"]\nmod effort;\n', encoding="utf-8")
            subprocess.run([rustc, "--edition=2024", "--test", str(harness), "-o", str(binary)], check=True)
            subprocess.run([str(binary)], check=True)


if __name__ == "__main__":
    unittest.main()
