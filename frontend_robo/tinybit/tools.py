"""Tiny:bit 専用の環境、MakeCode の HEX 生成、片付け。"""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess

from desktop import launcher
from desktop.cli import USB_PROGRAM_INFO, error, info, ok, warn
from desktop.electron import _shared_setup, check_closed, node_tools, prepare, setup_reuse
from desktop.workspace import prepare_python, remove_owned_workspace

PROGRAM = "aidiy_tinybit"
製品 = Path(__file__).resolve().parent
環境 = 製品 / ".tinybit"
所有印 = 環境 / ".owner"
識別子 = PROGRAM + "_v1"
専用Python = 環境 / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
モジュール = 環境 / "node_modules"


def 専用か確認():
    if (製品.resolve() != 製品 or 環境.resolve() != 環境 or 所有印.is_symlink()
            or not 所有印.is_file() or 所有印.read_text(encoding="utf-8") != 識別子):
        raise ValueError("Tiny:bit 専用の作業フォルダを確認できません。処理を中止します。")


def 停止を確認():
    check_closed(環境, "Tiny:bit")


def 実行(*引数, cwd=環境, **kwargs):
    subprocess.run(引数, cwd=cwd, check=True, **kwargs)


def prepare_makecode_dependencies(product, work, npm, run):
    """package.json の世代で初期導入を判定する。lock は初回導入時だけコピーする。"""
    inputs = ("package.json", "package-lock.json")
    manifest = (product / inputs[0]).read_bytes()
    stamp = work / ".dependency-source.json"
    fingerprint = hashlib.sha256(manifest).hexdigest()
    modules = work / "node_modules"
    try:
        same = (json.loads(stamp.read_text(encoding="utf-8")) == fingerprint
                and (work / inputs[0]).read_bytes() == manifest)
    except (OSError, KeyError, ValueError, TypeError):
        same = False
    if not same or not all((modules / name).is_file() for name in (
            ".package-lock.json", "electron/install.js", "pxt/cli.js", "pxt-microbit/package.json")):
        # npm ci が成功した後にだけ配布元の世代を記録する。
        stamp.unlink(missing_ok=True)
        for name in inputs:
            shutil.copyfile(product / name, work / name)
        run(npm, "ci", "--include=dev", "--ignore-scripts", "--prefer-offline", "--no-audit", "--no-fund")
        stamp.write_text(json.dumps(fingerprint), encoding="utf-8")


def prepare_makecode_config(work):
    """npm が除去することのある CLI 設定だけを、再インストールせずに補う。"""
    path = work / "node_modules/pxtcli.json"
    if path.resolve() != path.absolute() or path.is_symlink():
        raise ValueError("MakeCode の設定先にリンクがあります。")
    try:
        settings = json.loads(path.read_text(encoding="utf-8-sig"))
    except (FileNotFoundError, ValueError):
        settings = {}
    if not isinstance(settings, dict):
        settings = {}
    if settings.get("targetdir") != "pxt-microbit":
        settings["targetdir"] = "pxt-microbit"
        path.write_text(json.dumps(settings), encoding="utf-8")


def prepare_tinybit_runtime(product, work, npm, run):
    prepare_makecode_dependencies(product, work, npm, run)
    prepare(work, "Tiny:bit", npm)
    prepare_makecode_config(work)


def setup():
    _, npm = node_tools()
    if not 環境.exists():
        if 製品.resolve() != 製品:
            raise ValueError("製品フォルダのリンク先を確認してください。")
        環境.mkdir()
        所有印.write_text(識別子, encoding="utf-8")
    専用か確認()
    cache, _ = setup_reuse(製品, 環境, outputs=(
        モジュール / "pxt/cli.js", モジュール / "pxt-microbit/package.json",
        モジュール / ".package-lock.json",
    ))
    reused = cache.ready()
    if reused:
        warn("ソース変更なし。既存のモジュールを再利用し、Python・MakeCode 設定・起動コマンドを確認します。")
    else:
        停止を確認()
        cache.begin()
        info("1/3 音声・USB 転送用の Python を準備しています。")
    prepare_python(環境, 専用Python, 製品 / "requirements.txt",
                   "import tkinter, edge_tts, imageio_ffmpeg; imageio_ffmpeg.get_ffmpeg_exe()",
                   label="Tiny:bit", reused=reused)
    if reused:
        prepare_makecode_config(環境)
    else:
        info("2/3 Electron と MakeCode を準備しています。")
        prepare_tinybit_runtime(製品, 環境, npm, 実行)
        info("3/3 aidiy_tinybit の起動確認とランチャー登録を実行します。")
    launcher.install(製品, PROGRAM)
    if not reused:
        cache.save()
    info(USB_PROGRAM_INFO)


def build(反映=False):
    専用か確認()
    リモコン = 製品 / "aidiy_tinybit/remote"
    原本 = 製品 / "aidiy_tinybit/firmware"
    cli = モジュール / "pxt/cli.js"
    if not cli.is_file():
        raise ValueError("先に frontend_robo で python _setup.py --target tinybit を実行してください。")
    prepare_makecode_config(環境)
    作業 = 環境 / "project"
    作業.mkdir(exist_ok=True)
    if 作業.resolve() != 作業:
        raise ValueError("ビルド先のリンクを確認してください。")
    出力 = 作業 / "built/binary.hex"
    _shared_setup()
    from _build_reuse import BuildReuse
    sources = ("main.ts", "voice.ts", "appearance.cpp", "pxt.json")
    inputs = (Path(__file__), *(原本 / name for name in sources),
              製品 / "package.json", cli, モジュール / "pxt-microbit/package.json")
    inputs += tuple(Path(path).resolve() for tool in ("node", "npm") if (path := shutil.which(tool)))
    cache = BuildReuse(作業 / ".aidiy-build-hex.json", sources=inputs, outputs=(出力,))
    if not 反映 and cache.ready():
        warn("ソース変更無し、既存の HEX を再利用します。")
        return
    cache.begin()
    if 反映:
        # 通常ビルドでは自己テストを実行しない。配布用の更新時だけ検証し、失敗時だけ出力を表示する。
        try:
            実行("node", "--test", "test.cjs", cwd=リモコン, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        except subprocess.CalledProcessError as exc:
            if exc.output:
                error(exc.output.decode("utf-8", errors="replace").rstrip())
            raise ValueError("Tiny:bit の自己テストに失敗したため、配布用 HEX は更新しません。") from exc
    for name in sources:
        shutil.copyfile(原本 / name, 作業 / name)
    出力.unlink(missing_ok=True)
    # MakeCode は node:http / node:https を使用する。既存プロキシを PXT 子プロセスだけで有効にする。
    pxt_env = dict(os.environ)
    pxt_env.setdefault("NODE_USE_ENV_PROXY", "1")
    実行("node", cli, "install", cwd=作業, env=pxt_env)
    実行("node", cli, "build", cwd=作業, env={**pxt_env, "PXT_COMPILE_SWITCHES": "csv-mbcodal"})
    # 配布用の複合版は OS にかかわらず既存の CRLF 形式で照合・保存する。
    内容 = 出力.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
    if not 内容.startswith(b":") or b":00000001FF" not in 内容 or len(内容) < 100000:
        raise ValueError("有効な .hex を確認できません。")
    照合値 = hashlib.sha256(内容).hexdigest()
    ok(f"HEX を生成しました: {出力}")
    info(f"SHA-256: {照合値}")
    if 反映:
        転送用 = 原本 / "tinybit-plus-ble.hex"
        作成中 = 転送用.with_suffix(".hex.tmp")
        作成中.write_bytes(内容)
        作成中.replace(転送用)
        転送用.with_suffix(".sha256").write_text(照合値 + "\n", encoding="utf-8")
        ok("転送用の複合版を更新しました。実機への書き込みは行っていません。")
    else:
        info("転送用に採用する場合だけ python _build.py --apply を実行してください。")
    cache.save()


def cleanup():
    if not 環境.exists():
        launcher.remove(製品, PROGRAM)
        info("削除する専用環境はありません。")
        return
    専用か確認()
    remove_owned_workspace(環境, "Tiny:bit")
    launcher.remove(製品, PROGRAM)
    ok("資料と転送用の .hex は残しています。")
