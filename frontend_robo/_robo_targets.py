"""Tiny:bit と PieCar の共通 CLI。専用環境と配布ファイルは製品別。"""
from contextlib import contextmanager
from hashlib import sha256
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen
import venv

import _robo_launcher as launcher
from _robo_electron import check_closed, install_piecar
from _robo_messages import info, ok, warn

PIECAR = Path(__file__).resolve().parent / "piecar"
OWNER = "aidiy_piecar_v1"
PIECAR_PHOTO_URL = "https://osoyoo.com/picture/pie_car_V4/1.jpg"
PIECAR_PHOTO_SHA256 = "72e38584c725d458f336faca576e9ad80bba9928504eb83dae72cbfe91ab045b"
PIECAR_PHOTO_LIMIT = 2 * 1024 * 1024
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
            directory = "tinybit_plus" if name == "tinybit" else "piecar_bt"
            info(f"作業ディレクトリ: {Path(__file__).resolve().parent / directory}")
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


def prepare_piecar_photo(work, root):
    """Cache the pinned maker reference once; the desktop does not fetch it."""
    assets = work / "assets"
    destination = assets / "piecar-product.jpg"
    _確認(assets, root=root)
    _確認(destination, root=root)
    try:
        if destination.is_file() and destination.stat().st_size <= PIECAR_PHOTO_LIMIT:
            if sha256(destination.read_bytes()).hexdigest() == PIECAR_PHOTO_SHA256:
                return True
        request = Request(PIECAR_PHOTO_URL, headers={"User-Agent": "AiDiy PieCar setup/2027", "Accept": "image/jpeg"})
        with urlopen(request, timeout=6) as response:
            if response.geturl() != PIECAR_PHOTO_URL:
                raise ValueError("公式写真の参照先が変更されました。")
            data = response.read(PIECAR_PHOTO_LIMIT + 1)
        if (len(data) > PIECAR_PHOTO_LIMIT or not data.startswith(b"\xff\xd8")
                or sha256(data).hexdigest() != PIECAR_PHOTO_SHA256):
            raise ValueError("公式写真の照合に失敗しました。")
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
        warn(f"PieCar の製品写真は未配置です。車体イラストを使います: {error}")
        return False


def setup_piecar(root=PIECAR):
    with _排他(root) as work:
        bt = root.with_name("piecar_bt")
        requirements = bt / "requirements-build.txt"
        _確認(requirements, root=bt)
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
                        "--disable-pip-version-check", "-r", requirements], cwd=bt, check=True)
        subprocess.run([python, "-B", "-c", "from pyfatfs.PyFatFS import PyFatFS"], cwd=bt, check=True)
        ok("PieCar の FAT32 ビルド環境を準備しました。")
        info("Tiny:bit と同じ Electron を準備しています。")
        install_piecar(work)
        if prepare_piecar_photo(work, root):
            ok("PieCar の製品写真をローカルに準備しました。")
        info("aidiy_piecar_bt の起動確認とランチャー登録を実行します。")
        launcher.install(bt, "aidiy_piecar_bt")


def build_piecar(replace=False, root=PIECAR):
    with _排他(root) as work:
        if not _exists(work):
            raise ValueError("先に python _setup.py --target piecar を実行してください。")
        _環境確認(work, root)
        python = _python(work, root)
        bt = root.with_name("piecar_bt")
        builder = bt / "_build.py"
        _確認(builder, root=bt)
        if not python.is_file() or not builder.is_file():
            raise ValueError("PieCar のビルド環境または _build.py がありません。")
        args = [python, "-B", "-X", "utf8", builder]
        if replace:
            args.append("--replace")
        info(f"実行中: {builder}" + (" --replace" if replace else ""))
        subprocess.run(args, cwd=bt, check=True)
        info(f"実行中: {builder} --check")
        subprocess.run([python, "-B", "-X", "utf8", builder, "--check"], cwd=bt, check=True)


def cleanup_piecar(root=PIECAR):
    with _排他(root) as work:
        if not _exists(work):
            launcher.remove(root.with_name("piecar_bt"), "aidiy_piecar_bt")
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
        launcher.remove(root.with_name("piecar_bt"), "aidiy_piecar_bt")
        ok("PieCar 専用環境を削除しました。FAT32 イメージと OS キャッシュは残しています。")
