"""Robo の共通 CLI。専用環境と配布ファイルは製品別。"""
from contextlib import contextmanager
import errno
from hashlib import sha256
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen
import venv

import _robo_launcher as launcher
from _robo_electron import check_closed, install_piecar, setup_reuse, stop_for_cleanup
from _robo_messages import error, header, info, ok, warn

PIECAR = Path(__file__).resolve().parent / "piecar"
OWNER = "aidiy_piecar_v1"
PIECAR_PHOTO_URL = "https://osoyoo.com/picture/pie_car_V4/1.jpg"
PIECAR_PHOTO_SHA256 = "72e38584c725d458f336faca576e9ad80bba9928504eb83dae72cbfe91ab045b"
PIECAR_PHOTO_LIMIT = 2 * 1024 * 1024
PIECAR_HAND_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
PIECAR_HAND_SHA256 = "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"
ERRORS = (OSError, ValueError, subprocess.CalledProcessError)
機種名 = {"tinybit": "Tiny:bit", "piecar": "PieCar", "esp32dsp": "esp32dsp"}


def 対象引数(parser):
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--target", choices=("all", *機種名),
                         help="確認を省略して対象を指定")
    options.add_argument("--auto", action="store_true", help="確認を省略して全対象を実行")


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


def 対象一覧(target):
    if target == "all":
        return tuple(機種名)
    return (target,) if isinstance(target, str) else tuple(target or ())


def 対象確認(operation, *, default="n", candidates="all"):
    choices = "y/n/[a]auto" if default == "a" else "y/[n]/a(auto)"
    mode = 確認入力(f"{operation}しますか？ {choices} ? ", ("y", "n", "a"), default)
    if mode == "a":
        return candidates
    if mode != "y":
        return None
    if isinstance(candidates, str) and candidates != "all":
        return candidates
    selected = []
    for name in 対象一覧(candidates):
        choice = 確認入力(f"{機種名[name]} [Y]/n ? ", ("y", "n"), "y")
        if choice is None:
            return None
        if choice == "y":
            selected.append(name)
    if len(selected) == len(機種名):
        return "all"
    return selected[0] if len(selected) == 1 else tuple(selected) or None


def ビルド確認(target):
    outputs = {"tinybit": "HEX", "piecar": "起動用 SD イメージ", "esp32dsp": "ファームウェア"}
    choices = "、".join(f"{機種名[name]}（{outputs[name]}）" for name in 対象一覧(target))
    info(f"ビルド対象は {choices} です。実機や SD カードには書き込みません。")
    return 対象確認("ビルド", default="a", candidates=target)


def 選択処理(target, tinybit, piecar, esp32dsp, *, operation=None):
    failures = []
    selected = 対象一覧(target)
    for name, run in (("tinybit", tinybit), ("piecar", piecar), ("esp32dsp", esp32dsp)):
        if name in selected:
            label = 機種名[name]
            if operation:
                header(f"{label} {operation}")
            else:
                info("対象: " + label)
            info(f"作業ディレクトリ: {Path(__file__).resolve().parent / name}")
            try:
                run()
            except ERRORS as exc:
                if not operation:
                    failures.append(f"{name}: {exc}")
                    continue
                if isinstance(exc, subprocess.CalledProcessError):
                    cmd = exc.cmd
                    program = Path(str(cmd[0] if isinstance(cmd, (list, tuple)) else cmd)).name
                    detail = f"{program} が異常終了しました（終了コード {exc.returncode}）。「{label} {operation}」の出力を確認してください。"
                else:
                    detail = str(exc)
                error(f"{label}: {detail}")
                if operation == "ビルド":
                    lines = [line.strip() for line in detail.splitlines() if line.strip()]
                    summary = " ".join(lines[:2]) or "原因は製品別ログを確認してください。"
                    if len(summary) > 240:
                        summary = summary[:239] + "…"
                    failures.append(f"{label}: {summary}")
                else:
                    failures.append(name)
    if failures:
        raise ValueError(("\n" if operation == "ビルド" else " / ").join(failures))


def _exists(path):
    return os.path.lexists(path)


def _確認(path, *, root=PIECAR):
    if path.resolve() != path or not path.is_relative_to(root) or path.is_symlink():
        raise ValueError(f"PieCar の作業場所にリンクがあります: {path}")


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


@contextmanager
def _排他(root):
    _確認(root, root=root)
    if not root.is_dir():
        raise ValueError("PieCar フォルダがありません。")
    with workspace_lock(root / ".piecar.lock", "PieCar"):
        yield root / ".piecar"


def _環境確認(work, root, owner=OWNER):
    _確認(work, root=root)
    marker = work / ".owner"
    _確認(marker, root=root)
    if not work.is_dir() or not marker.is_file() or marker.read_text(encoding="utf-8") != owner:
        raise ValueError("PieCar 専用環境の所有印を確認できません。")
    return marker


def _python(work, root):
    exe = work / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    _確認(exe, root=root)
    return exe


def _piecar_asset(work, root, name, url, digest, limit, accept, timeout, description):
    """セットアップ中だけ取得し、照合済みの資材だけをローカルで使う。"""
    assets = work / "assets"
    destination = assets / name
    _確認(assets, root=root)
    _確認(destination, root=root)
    try:
        if destination.is_file() and destination.stat().st_size <= limit:
            if sha256(destination.read_bytes()).hexdigest() == digest:
                return True
        request = Request(url, headers={"User-Agent": "AiDiy PieCar setup/2027", "Accept": accept})
        with urlopen(request, timeout=timeout) as response:
            if response.geturl() != url:
                raise ValueError("参照先が変更されました。")
            data = response.read(limit + 1)
        if (len(data) > limit or sha256(data).hexdigest() != digest
                or (accept == "image/jpeg" and not data.startswith(b"\xff\xd8"))):
            raise ValueError("ファイルの照合に失敗しました。")
        assets.mkdir(exist_ok=True)
        with NamedTemporaryFile(dir=assets, delete=False) as temporary:
            temp = Path(temporary.name)
            try:
                temporary.write(data)
                temporary.close()
                temp.replace(destination)
            finally:
                temp.unlink(missing_ok=True)
        return True
    except (OSError, ValueError) as error:
        warn(f"PieCar の{description}は未配置です。{error}")
        return False


def prepare_piecar_photo(work, root):
    return _piecar_asset(work, root, "piecar-product.jpg", PIECAR_PHOTO_URL, PIECAR_PHOTO_SHA256,
                         PIECAR_PHOTO_LIMIT, "image/jpeg", 6, "製品写真")


def prepare_piecar_hands(work, root):
    return _piecar_asset(work, root, "hand_landmarker.task", PIECAR_HAND_URL, PIECAR_HAND_SHA256,
                         8 * 1024 * 1024, "*/*", 25, "指差し認識モデル")


def _prepare_piecar_pc(root):
    from piecar.pc_auth import prepare_project
    ok(prepare_project(root))


def prepare_python(work, python, requirements, imports, *, label, reused):
    """Electron の再利用中でも専用 Python を確認し、不足時は Python だけを補う。"""
    folder = work / "venv"
    config = folder / "pyvenv.cfg"
    for path in (python, config, requirements):
        _確認(path, root=work.parent)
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


# requirements-build.txt の条件を専用 Python 側で評価する。
PIECAR_IMPORTS = """\
import platform, sys
from pyfatfs.PyFatFS import PyFatFS
import dbus_next, edge_tts, httpx, yaml, ruamel.yaml
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image
if sys.platform == "win32" and platform.machine() == "AMD64":
    import numpy
    from mediapipe.tasks.python.vision import HandLandmarker
"""


def setup_piecar(root=PIECAR):
    label, program, owner = "PieCar", launcher.PIECAR, OWNER
    with _排他(root) as work:
        # PC 登録は標準ライブラリだけで準備でき、専用環境や生成物の有無に依存しない。
        _prepare_piecar_pc(root)
        requirements = root / "requirements-build.txt"
        _確認(requirements, root=root)
        if not requirements.is_file():
            raise ValueError("requirements-build.txt がありません。")
        if not _exists(work):
            work.mkdir()
            (work / ".owner").write_text(owner, encoding="utf-8")
        _環境確認(work, root, owner)
        python = _python(work, root)
        cache, _ = setup_reuse(root, work)
        reused = cache.ready()
        if reused:
            warn("ソース変更なし。Electron を再利用し、Python・資材・起動コマンドを確認します。")
        else:
            check_closed(work, label)
            cache.begin()
        prepare_python(work, python, requirements, PIECAR_IMPORTS, label=label, reused=reused)
        if not reused:
            install_piecar(work)
        # 資材は個別に照合し、欠けたものだけを補う。依存モジュールの再作成は不要。
        if prepare_piecar_photo(work, root):
            ok(f"{label} の製品写真をローカルに準備しました。")
        if sys.platform == "win32" and prepare_piecar_hands(work, root):
            ok(f"{label} の指差し認識モデルをローカルに準備しました。")
        launcher.install(root, program)
        if not reused:
            cache.save()


def build_piecar(replace=False, root=PIECAR):
    label, owner = "PieCar", OWNER
    with _排他(root) as work:
        _prepare_piecar_pc(root)
        if not _exists(work):
            raise ValueError(f"先に {label} の _setup.py を実行してください。")
        _環境確認(work, root, owner)
        python = _python(work, root)
        builder = root / "_build.py"
        _確認(builder, root=root)
        if not python.is_file() or not builder.is_file():
            raise ValueError("ビルド環境または _build.py がありません。")
        args = [python, "-B", "-X", "utf8", builder, "--image-only"]
        if replace:
            args.append("--replace")
        info(f"実行中: {builder}" + (" --replace" if replace else ""))
        # 機種別ビルドで新規生成時に全体を照合し、変更なしのときは WSL と再読込を省く。
        result = subprocess.run(args, cwd=root, stderr=subprocess.PIPE, encoding="utf-8", errors="replace")
        detail = result.stderr.strip()
        if result.returncode:
            # 子の stdout は通常どおり表示し、stderr の原因を親のビルド結果にも引き継ぐ。
            if detail:
                prefix = root.name + ": "
                raise ValueError(detail.removeprefix(prefix))
            result.check_returncode()
        if detail:
            print(detail, file=sys.stderr, flush=True)


def cleanup_piecar(root=PIECAR):
    label, program, owner = "PieCar", launcher.PIECAR, OWNER
    with _排他(root) as work:
        if not _exists(work):
            launcher.remove(root, program)
            info("削除する専用環境はありません。")
            return
        _環境確認(work, root, owner)
        remove_owned_workspace(work, label)
        launcher.remove(root, program)
        ok(f"{label} 専用環境を削除しました。生成済みイメージとOSキャッシュは残しています。")
