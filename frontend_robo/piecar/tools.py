"""PieCar の PC 登録、資材、専用環境、起動用 SD イメージのビルド。"""
from contextlib import contextmanager
from hashlib import sha256
import os
from pathlib import Path
import subprocess
import sys
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen

from desktop import electron, launcher
from desktop.cli import info, ok, warn
from desktop.workspace import prepare_python, remove_owned_workspace, workspace_lock

PIECAR = Path(__file__).resolve().parent
PROGRAM = "aidiy_piecar"
OWNER = PROGRAM + "_v1"
PIECAR_PHOTO_URL = "https://osoyoo.com/picture/pie_car_V4/1.jpg"
PIECAR_PHOTO_SHA256 = "72e38584c725d458f336faca576e9ad80bba9928504eb83dae72cbfe91ab045b"
PIECAR_PHOTO_LIMIT = 2 * 1024 * 1024
PIECAR_HAND_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
PIECAR_HAND_SHA256 = "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"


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
    with workspace_lock(root / ".piecar.lock", "PieCar"):
        yield root / ".piecar"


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


def setup(root=PIECAR):
    label = "PieCar"
    with _排他(root) as work:
        # PC 登録は標準ライブラリだけで準備でき、専用環境や生成物の有無に依存しない。
        _prepare_piecar_pc(root)
        requirements = root / "requirements-build.txt"
        _確認(requirements, root=root)
        if not requirements.is_file():
            raise ValueError("requirements-build.txt がありません。")
        if not _exists(work):
            work.mkdir()
            (work / ".owner").write_text(OWNER, encoding="utf-8")
        _環境確認(work, root)
        python = _python(work, root)
        cache, _ = electron.setup_reuse(root, work, sources=(root.parent / "protocol",))
        reused = cache.ready()
        if reused:
            warn("ソース変更なし。Electron を再利用し、Python・資材・起動コマンドを確認します。")
        else:
            electron.check_closed(work, label)
            cache.begin()
        prepare_python(work, python, requirements, PIECAR_IMPORTS, label=label, reused=reused)
        if not reused:
            electron.install_runtime(work, label, "aidiy-piecar-runtime")
        # 資材は個別に照合し、欠けたものだけを補う。依存モジュールの再作成は不要。
        if prepare_piecar_photo(work, root):
            ok(f"{label} の製品写真をローカルに準備しました。")
        if sys.platform == "win32" and prepare_piecar_hands(work, root):
            ok(f"{label} の指差し認識モデルをローカルに準備しました。")
        launcher.install(root, PROGRAM)
        if not reused:
            cache.save()


def build(replace=False, root=PIECAR):
    label = "PieCar"
    with _排他(root) as work:
        _prepare_piecar_pc(root)
        if not _exists(work):
            raise ValueError(f"先に {label} の _setup.py を実行してください。")
        _環境確認(work, root)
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


def cleanup(root=PIECAR):
    label = "PieCar"
    with _排他(root) as work:
        if not _exists(work):
            launcher.remove(root, PROGRAM)
            info("削除する専用環境はありません。")
            return
        _環境確認(work, root)
        remove_owned_workspace(work, label)
        launcher.remove(root, PROGRAM)
        ok(f"{label} 専用環境を削除しました。生成済みイメージとOSキャッシュは残しています。")
