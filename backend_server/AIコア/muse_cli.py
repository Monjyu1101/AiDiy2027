# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""Meta の公式ランチャーと同じ現行バイナリを使い、シェルを介さず exec を呼ぶ。"""
import os
from pathlib import Path
import re


def museコマンド():
    windows = os.name == "nt"
    names = os.environ.get("PATH", "").split(os.pathsep)
    dirs = [Path(p.strip('"')) for p in names if p and Path(p.strip('"')).is_absolute()]
    if os.environ.get("MUSE_INSTALL_DIR"):
        dirs.append(Path(os.environ["MUSE_INSTALL_DIR"]))
    if windows:
        if os.environ.get("LOCALAPPDATA"):
            dirs.append(Path(os.environ["LOCALAPPDATA"]) / "Programs" / "muse")
    else:
        dirs.append(Path.home() / ".local" / "bin")
    for folder in dict.fromkeys(dirs):
        if not folder.is_absolute():
            continue
        try:
            launcher = (folder / ("muse.cmd" if windows else "muse")).resolve(strict=True)
            if not launcher.is_file() or (not windows and not os.access(launcher, os.X_OK)):
                continue
            folder = launcher.parent
            if windows and not (folder / ".muse-launcher.ps1").is_file():
                continue
            receipt_file = folder / ".muse-version"
            if not receipt_file.is_file() or receipt_file.stat().st_size > 80:
                continue
            with receipt_file.open(encoding="utf-8-sig") as stream:
                receipt = stream.read(81)
            if len(receipt) > 80:
                continue
            version = receipt.strip()
            if not re.fullmatch(r"\d+\.\d+\.\d+-R\d+(?:\.\d+)?", version):
                continue
            binary = folder / f"muse-bin-{version}{'.exe' if windows else ''}"
            if binary.is_file() and os.access(binary, os.X_OK):
                return str(binary)
        except (OSError, RuntimeError, UnicodeError):
            continue
    return ""


def muse実行引数(base, model, workspace, *, readonly, auto_approve):
    if not base[0]:
        raise ValueError("Muse Code 本体を確認できません。導入状況を確認してください。")
    args = [*base, "exec", "--disable-request-user-input"]
    if workspace:
        args.extend(["--workspace", workspace])
    if model and model.lower() not in ("auto", "same"):
        args.extend(["--model", model])
    if readonly:
        # 信頼済みプロジェクトのフックは、モデルのツール権限とは独立して実行される。
        if workspace and (Path(workspace) / ".muse" / "hooks.json").exists():
            raise ValueError("Muse Code のプロジェクトフックがあるため、読み取り専用で実行できません。")
        args.extend(["--permission-profile", ":read-only", "--disable-shell", "--disable-write",
                     "--disable-web-tools", "--disable-reminders", "--no-foreign-personal-context",
                     "--no-session-log", "-c", 'run.toolset=["read_file","search"]',
                     "-c", "hooks={}", "-c", "managed_hooks_path=null"])
    elif auto_approve:
        args.append("--yolo")
    return args
