"""Tiny:bit と PieCar の共通 CLI。専用環境と配布ファイルは製品別。"""
from contextlib import contextmanager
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
from _robo_electron import check_closed, install_piecar, setup_reuse
from _robo_messages import error, header, info, ok, warn

PIECAR = Path(__file__).resolve().parent / "piecar_bt"
PIECAR_DIRECT = PIECAR.with_name("piecar_direct")
OWNER = "aidiy_piecar_v1"
PIECAR_PHOTO_URL = "https://osoyoo.com/picture/pie_car_V4/1.jpg"
PIECAR_PHOTO_SHA256 = "72e38584c725d458f336faca576e9ad80bba9928504eb83dae72cbfe91ab045b"
PIECAR_PHOTO_LIMIT = 2 * 1024 * 1024
ERRORS = (OSError, ValueError, subprocess.CalledProcessError)


def 対象引数(parser):
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--target", choices=("all", "tinybit", "piecar-bt", "piecar-direct", "piecar", "esp32dsp"),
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


def 対象確認(operation, *, default="n"):
    choices = "y/n/[a]auto" if default == "a" else "y/[n]/a(auto)"
    mode = 確認入力(f"{operation}しますか？ {choices} ? ", ("y", "n", "a"), default)
    if mode == "a":
        return "all"
    if mode != "y":
        return None
    selected = []
    for name, label in (("tinybit", "Tiny:bit"), ("piecar-bt", "PieCar-BT"), ("piecar-direct", "PieCar-Direct"), ("esp32dsp", "esp32dsp")):
        choice = 確認入力(f"{label} [Y]/n ? ", ("y", "n"), "y")
        if choice is None:
            return None
        if choice == "y":
            selected.append(name)
    if len(selected) == 4:
        return "all"
    if selected == ["piecar-bt", "piecar-direct"]:
        return "piecar"
    return selected[0] if len(selected) == 1 else tuple(selected) or None


def 選択処理(target, tinybit, piecar_bt, piecar_direct, esp32dsp, *, operation=None):
    failures = []
    selected = {"tinybit", "piecar-bt", "piecar-direct", "esp32dsp"} if target == "all" else (
        {"piecar-bt", "piecar-direct"} if target == "piecar" else
        {target} if isinstance(target, str) else set(target or ()))
    for name, directory, label, run in (
        ("tinybit", "tinybit", "Tiny:bit", tinybit),
        ("piecar-bt", "piecar_bt", "PieCar-BT", piecar_bt),
        ("piecar-direct", "piecar_direct", "PieCar-Direct", piecar_direct),
        ("esp32dsp", "esp32dsp", "esp32dsp", esp32dsp),
    ):
        if name in selected:
            if operation:
                header(f"{label} {operation}")
            else:
                info("対象: " + label)
            info(f"作業ディレクトリ: {Path(__file__).resolve().parent / directory}")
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


def _版情報(direct):
    return ("PieCar-Direct", "aidiy_piecar_direct", "aidiy_piecar_direct_v1") if direct else (
            "PieCar-BT", "aidiy_piecar_bt", OWNER)


def setup_piecar(root=PIECAR, *, direct=False):
    label, program, owner = _版情報(direct)
    with _排他(root) as work:
        requirements = root / "requirements-build.txt"
        _確認(requirements, root=root)
        if not requirements.is_file():
            raise ValueError("requirements-build.txt がありません。")
        if not _exists(work):
            work.mkdir()
            (work / ".owner").write_text(owner, encoding="utf-8")
        _環境確認(work, root, owner)
        python = _python(work, root)
        cache, message = setup_reuse(root, work, outputs=(work / "venv/pyvenv.cfg",))
        if python.is_file() and cache.ready():
            if direct and os.name != "nt":
                warn("ソース変更無し、Direct版のビルド環境を再利用します。")
            else:
                warn(message)
                launcher.install(root, program)
            return
        check_closed(work, label)
        cache.begin()
        if not python.is_file():
            venv.create(work / "venv", with_pip=True, symlinks=False)
        info(f"実行中: {python} -m pip install -r {requirements}")
        subprocess.run([python, "-B", "-m", "pip", "install",
                        "--disable-pip-version-check", "-r", requirements], cwd=root, check=True)
        subprocess.run([python, "-B", "-c", "from pyfatfs.PyFatFS import PyFatFS"], cwd=root, check=True)
        ok(f"{label} の Python 環境を準備しました。")
        install_piecar(work)
        if prepare_piecar_photo(work, root):
            ok(f"{label} の製品写真をローカルに準備しました。")
        if direct and os.name != "nt":
            subprocess.run(["node", root / program / "remote/launch.cjs", "--check"], cwd=root, check=True)
            info("Direct版のPC無線接続はWindows専用です。ここではビルド環境のみ登録しました。")
        else:
            launcher.install(root, program)
        cache.save()


def setup_piecar_direct(root=PIECAR_DIRECT):
    return setup_piecar(root, direct=True)


def build_piecar(replace=False, root=PIECAR, *, direct=False):
    label, _, owner = _版情報(direct)
    with _排他(root) as work:
        if not _exists(work):
            raise ValueError(f"先に {label} の _setup.py を実行してください。")
        _環境確認(work, root, owner)
        python = _python(work, root)
        builder = root / "_build.py"
        _確認(builder, root=root)
        if not python.is_file() or not builder.is_file():
            raise ValueError("ビルド環境または _build.py がありません。")
        args = [python, "-B", "-X", "utf8", builder]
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


def build_piecar_direct(replace=False, root=PIECAR_DIRECT):
    return build_piecar(replace, root, direct=True)


def cleanup_piecar(root=PIECAR, *, direct=False):
    label, program, owner = _版情報(direct)
    with _排他(root) as work:
        check_closed(work, label)
        if not _exists(work):
            launcher.remove(root, program)
            info("削除する専用環境はありません。")
            return
        marker = _環境確認(work, root, owner)
        children = [child for child in work.iterdir() if child != marker]
        for child in children:
            _確認(child, root=root)
        for child in children:
            if child.is_dir():
                shutil.rmtree(child)
            else:
                child.unlink()
        marker.unlink()
        work.rmdir()
        launcher.remove(root, program)
        ok(f"{label} 専用環境を削除しました。生成済みイメージとOSキャッシュは残しています。")


def cleanup_piecar_direct(root=PIECAR_DIRECT):
    return cleanup_piecar(root, direct=True)
