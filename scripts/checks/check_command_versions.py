# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""セットアップ済みの command シリーズで、配布元の版と --version の1行表示を照合する。"""

import argparse
from datetime import datetime
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import tomllib

ROOT = Path(__file__).resolve().parents[2]


def package_versions():
    def package(path):
        return json.loads((ROOT / path).read_text(encoding="utf-8"))

    cargo = (ROOT / "command_codex/codex-rs/Cargo.toml").read_text(encoding="utf-8")
    return {
        "aidiy_hermes": package("command_hermes/install-stamp.json")["baseVersion"],
        "aidiy_pi": package("command_pi/packages/coding-agent/package.json")["version"],
        "aidiy_gemini": re.split(r"[-+]", package("command_gemini/package.json")["version"], maxsplit=1)[0],
        "aidiy_codex": tomllib.loads(cargo)["workspace"]["package"]["version"],
    }


def check(program, version, date):
    directory = Path.home() / ".local/bin" if program == "aidiy_hermes" else ROOT / "_AIDIY" / program / "bin"
    launcher = directory / (program + (".cmd" if os.name == "nt" else ""))
    if not launcher.is_file():
        raise FileNotFoundError(f"ランチャーがありません {launcher}")
    keep = ("PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "SYSTEMDRIVE", "PROGRAMFILES", "LANG")
    env = {key: os.environ[key] for key in keep if key in os.environ}
    with tempfile.TemporaryDirectory(prefix="aidiy-version-") as home:
        for key in ("USERPROFILE", "HOME", "APPDATA", "LOCALAPPDATA", "HERMES_HOME"):
            env[key] = home
        # Codex は一時ディレクトリ配下の CODEX_HOME に補助コマンドを配置できない。
        temp = Path(home) / "tmp"
        codex_home = Path(home) / ".codex"
        temp.mkdir()
        codex_home.mkdir()
        env.update(TEMP=str(temp), TMP=str(temp), TMPDIR=str(temp), CODEX_HOME=str(codex_home))
        env.update(PYTHONUTF8="1", PYTHONDONTWRITEBYTECODE="1", NO_COLOR="1")
        result = subprocess.run(
            [str(launcher), "--version"], cwd=home, env=env, stdin=subprocess.DEVNULL,
            capture_output=True, encoding="utf-8", timeout=120, check=True,
        )
    match = re.fullmatch(r"([0-9]+\.[0-9]+\.[0-9]+) \(([0-9]{4}\.[0-9]{2}\.[0-9]{2})\) \+ AiDiy\n", result.stdout)
    if not match or match[1] != version:
        raise ValueError(f"版番号または表示形式が不一致です。配布元の版は {version} です")
    datetime.strptime(match[2], "%Y.%m.%d")
    if date and match[2] != date:
        raise ValueError(f"更新日が不一致です。期待値 {date}、表示 {match[2]}")
    print(program, result.stdout.rstrip())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--date", help="全 CLI の更新日も照合する場合は YYYY.MM.DD で指定")
    args = parser.parse_args()
    failed = False
    for program, version in package_versions().items():
        try:
            check(program, version, args.date)
        except (OSError, subprocess.SubprocessError, ValueError) as error:
            print(f"[NG] {program} {error}")
            failed = True
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
