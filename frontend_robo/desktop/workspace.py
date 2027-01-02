"""PC リモコンの専用作業領域を保護し、必要な機種の Python 環境を準備する。"""
from contextlib import contextmanager
import errno
import os
import shutil
import subprocess
import venv

from .cli import info, ok, warn
from .electron import check_closed, stop_for_cleanup


def remove_owned_workspace(work, label):
    """各機種で所有印を確認した後に呼ぶ。削除に失敗した場合は所有印を残して再試行できるようにする。"""
    stop_for_cleanup(work, label)
    marker = work / ".owner"
    children = [child for child in work.iterdir() if child != marker]
    for child in children:
        if child.is_symlink() or child.resolve() != child:
            raise ValueError(f"{label} の専用環境にリンクがあります: {child}")
    info(f"専用環境と一時ビルドを削除します: {work}")
    for child in children:
        if child.is_dir():
            shutil.rmtree(child)
        else:
            child.unlink()
    marker.unlink()
    work.rmdir()


@contextmanager
def workspace_lock(lock, label):
    """作業中だけ OS で排他し、異常終了後の空のロックフォルダは再利用する。"""
    if lock.is_symlink() or lock.resolve() != lock:
        raise ValueError(f"{label} の作業ロックがリンクです。")
    lock.mkdir(exist_ok=True)
    busy = f"{label} の別の処理が実行中です。"
    if any(lock.iterdir()):
        raise ValueError(busy)
    if os.name == "nt":
        # Windows はプロセスが強制終了された場合も最後のハンドルと一緒に印を消す。
        try:
            fd = os.open(lock / "active", os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_TEMPORARY)
        except FileExistsError:
            raise ValueError(busy) from None
        try:
            yield
        finally:
            os.close(fd)
            try:
                lock.rmdir()
            except OSError as exc:
                # ハンドルを閉じた直後に次の処理が取得・解放した場合。
                if exc.errno not in (errno.ENOENT, errno.ENOTEMPTY):
                    raise
        return

    import fcntl
    fd = os.open(lock, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError(busy) from None
        if not os.path.samestat(os.fstat(fd), lock.lstat()):
            raise ValueError(busy)
        try:
            yield
        finally:
            lock.rmdir()
    finally:
        os.close(fd)


def prepare_python(work, python, requirements, imports, *, label, reused):
    """Electron の再利用中でも専用 Python を確認し、不足時は Python だけを補う。"""
    folder = work / "venv"
    config = folder / "pyvenv.cfg"
    for path in (python, config, requirements):
        if path.resolve() != path or not path.is_relative_to(work.parent) or path.is_symlink():
            raise ValueError(f"{label} の作業場所にリンクがあります: {path}")
    present = python.is_file() and config.is_file()
    verify = [python, "-I", "-B", "-X", "utf8", "-c", imports]
    if reused:
        if present and subprocess.run(verify, cwd=work, stderr=subprocess.DEVNULL).returncode == 0:
            return
        check_closed(work, label)
        warn(f"{label} の専用 Python に不足があるため、Python 環境を再準備します。")
    if not present:
        venv.create(folder, with_pip=True, symlinks=False)
    info(f"実行中: {python} -m pip install -r {requirements}")
    subprocess.run([python, "-I", "-B", "-m", "pip", "install", "--disable-pip-version-check",
                    "--require-virtualenv", "-q", "-r", requirements], cwd=work, check=True)
    subprocess.run(verify, cwd=work, check=True)
    ok(f"{label} の Python 環境を準備しました。")
