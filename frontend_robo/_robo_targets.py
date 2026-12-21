"""Tiny:bit と PieCar の共通 CLI。専用環境と配布ファイルは製品別。"""
from contextlib import contextmanager
import os
from pathlib import Path
import shutil
import subprocess
import venv

import _piecar_launcher as launcher
from _robo_electron import check_closed, install_piecar
from _robo_messages import info, ok

PIECAR = Path(__file__).resolve().parent / "piecar"
OWNER = "aidiy_piecar_v1"
ERRORS = (OSError, ValueError, subprocess.CalledProcessError)


def 対象引数(parser):
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--target", choices=("all", "tinybit", "piecar"),
                         help="確認を省略して対象を指定")
    options.add_argument("--auto", action="store_true", help="確認を省略して両方を実行")


def 確認入力(prompt, choices, default):
    while True:
        try:
            answer = input(prompt).strip().lower()
        except EOFError:
            return None
        if not answer:
            return default
        if answer in choices:
            return answer
        info("表示されている選択肢を入力してください。")


def 対象確認(operation):
    mode = 確認入力(f"{operation}しますか？ y/n/[a]auto ? ", ("y", "n", "a"), "n")
    if mode == "a":
        return "all"
    if mode != "y":
        return None
    tinybit = 確認入力("Tinybit [Y]/n ? ", ("y", "n"), "y")
    if tinybit is None:
        return None
    piecar = 確認入力("PieCar  [Y]/n ? ", ("y", "n"), "y")
    if piecar is None:
        return None
    if tinybit == piecar == "y":
        return "all"
    if tinybit == "y":
        return "tinybit"
    if piecar == "y":
        return "piecar"
    return None


def 選択処理(target, tinybit, piecar):
    failures = []
    for name, run in (("tinybit", tinybit), ("piecar", piecar)):
        if target in ("all", name):
            info("対象: " + ("Tiny:bit" if name == "tinybit" else "PieCar"))
            info(f"作業ディレクトリ: {Path(__file__).resolve().parent / ("tinybit_plus" if name == "tinybit" else "piecar")}")
            try:
                run()
            except ERRORS as error:
                failures.append(f"{name}: {error}")
    if failures:
        raise ValueError(" / ".join(failures))


def _exists(path):
    return os.path.lexists(path)


def _確認(path, *, root=PIECAR):
    if path.resolve() != path or not path.is_relative_to(root) or path.is_symlink():
        raise ValueError(f"PieCar の作業場所にリンクがあります: {path}")


@contextmanager
def _排他(root):
    _確認(root, root=root)
    if not root.is_dir():
        raise ValueError("PieCar フォルダがありません。")
    lock = root / ".piecar.lock"
    try:
        lock.mkdir()
    except FileExistsError:
        raise ValueError("PieCar の別の処理が実行中です。異常終了時は処理終了を確認してから .piecar.lock を確認してください。") from None
    try:
        yield root / ".piecar"
    finally:
        lock.rmdir()


def _環境確認(work, root):
    _確認(work, root=root)
    marker = work / ".owner"
    _確認(marker, root=root)
    if not work.is_dir() or not marker.is_file() or marker.read_text(encoding="utf-8") != OWNER:
        raise ValueError("PieCar 専用環境の所有印を確認できません。")
    return marker


def _python(work, root):
    exe = work / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    _確認(exe, root=root)
    return exe


def setup_piecar(root=PIECAR):
    with _排他(root) as work:
        requirements = root / "requirements-build.txt"
        _確認(requirements, root=root)
        if not requirements.is_file():
            raise ValueError("PieCar の requirements-build.txt がありません。")
        if not _exists(work):
            work.mkdir()
            (work / ".owner").write_text(OWNER, encoding="utf-8")
        _環境確認(work, root)
        check_closed(work, "PieCar")
        python = _python(work, root)
        if not python.is_file():
            venv.create(work / "venv", with_pip=True, symlinks=False)
        info(f"実行中: {python} -m pip install -r {requirements}")
        subprocess.run([python, "-B", "-m", "pip", "install",
                        "--disable-pip-version-check", "-r", requirements], cwd=root, check=True)
        subprocess.run([python, "-B", "-c", "from pyfatfs.PyFatFS import PyFatFS"], cwd=root, check=True)
        ok("PieCar の FAT32 ビルド環境を準備しました。")
        info("Tiny:bit と同じ Electron を準備しています。")
        install_piecar(work)
        info("aidiy_piecar の起動確認とランチャー登録を実行します。")
        launcher.install(root)


def build_piecar(replace=False, root=PIECAR):
    with _排他(root) as work:
        if not _exists(work):
            raise ValueError("先に python _setup.py --target piecar を実行してください。")
        _環境確認(work, root)
        python = _python(work, root)
        builder = root / "_build.py"
        _確認(builder, root=root)
        if not python.is_file() or not builder.is_file():
            raise ValueError("PieCar のビルド環境または _build.py がありません。")
        args = [python, "-B", "-X", "utf8", builder]
        if replace:
            args.append("--replace")
        info(f"実行中: {builder}" + (" --replace" if replace else ""))
        subprocess.run(args, cwd=root, check=True)
        info(f"実行中: {builder} --check")
        subprocess.run([python, "-B", "-X", "utf8", builder, "--check"], cwd=root, check=True)


def cleanup_piecar(root=PIECAR):
    with _排他(root) as work:
        if not _exists(work):
            launcher.remove(root)
            info("削除する PieCar 専用環境はありません。")
            return
        marker = _環境確認(work, root)
        check_closed(work, "PieCar")
        children = [child for child in work.iterdir() if child != marker]
        # 先にすべて検査し、拒否したときは何も削除しない。
        for child in children:
            _確認(child, root=root)
        for child in children:
            if child.is_dir():
                shutil.rmtree(child)
            else:
                child.unlink()
        marker.unlink()
        work.rmdir()
        launcher.remove(root)
        ok("PieCar 専用環境を削除しました。FAT32 イメージと OS キャッシュは残しています。")
