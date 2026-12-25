"""PieCar 両版用の Raspberry Pi OS 作成処理。通常ファイルのみを扱う。"""
from __future__ import annotations

import hashlib
import json
import lzma
import os
from pathlib import Path
import platform
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from urllib.request import urlopen
import zipfile

NAME = "2026-12-18-raspios-trixie-armhf-lite.img.xz"
BASE = "https://downloads.raspberrypi.com/raspios_lite_armhf/images/raspios_lite_armhf-2026-12-18/" + NAME
SHA = "e6cf74d7dc6eed69aa6a5f4761296c33af87a4cbe4865ee2bf61e98d54c13d7a"
PARTITIONS = ((0x0C, 16384, 1048576), (0x83, 1064960, 4440064))
IMAGE_BYTES = (PARTITIONS[1][1] + PARTITIONS[1][2]) * 512
PRODUCTS = {"piecar_bt": "aidiy-piecar-sd-v4", "piecar_direct": "aidiy-piecar-direct-sd-v1"}
CHUNK = 2**20


def direct_protocol():
    """Direct 版だけが使用する。生成時と照合時で同じ通信仕様を参照する。"""
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "protocol"))
    try:
        from robo_protocol import PROTOCOL, VERSION
        return {"protocol": PROTOCOL, "version": VERSION}
    finally:
        sys.path.pop(0)


def digest(path):
    with path.open("rb") as data:
        return hashlib.file_digest(data, "sha256").hexdigest()


def source_digest(entry):
    """OS に組み込むファイルと生成処理だけを、Windows / WSL 共通の相対名と内容で比較する。"""
    from _build_sd import image_sources

    entry = entry.resolve()
    common = Path(__file__).resolve().parent
    root = common.parents[1]
    paths = [entry, entry.with_name("_build_sd.py"), common / "sd_image.py",
             common / "_build_environment.py", common / "raspi/motor.sha256",
             root / "LICENSE", *image_sources()]
    files = {}
    for path in paths:
        if path.is_symlink() or not path.is_file() or path.resolve() != path:
            raise ValueError(f"ビルド元を確認してください: {path}")
        files[path.relative_to(root).as_posix()] = digest(path)
    return hashlib.sha256(json.dumps(files, sort_keys=True).encode("utf-8")).hexdigest()


def fetch(url, expected, directory):
    destination = directory / url.rsplit("/", 1)[1]
    if not url.startswith("https://") or destination.is_symlink():
        raise ValueError("取得先または保存先が不正です。")
    if not destination.exists():
        directory.mkdir(parents=True, exist_ok=True)
        print(f"取得中: {destination.name}", flush=True)
        with tempfile.TemporaryDirectory(dir=directory) as scratch:
            tmp = Path(scratch) / "download"
            with urlopen(url, timeout=90) as response, tmp.open("xb") as output:
                shutil.copyfileobj(response, output, CHUNK)
            if digest(tmp) != expected:
                raise ValueError(f"取得ファイルのSHA-256不一致: {destination.name}")
            os.link(tmp, destination)
    if not destination.is_file() or digest(destination) != expected:
        raise ValueError(f"キャッシュのSHA-256不一致: {destination.name}")
    return destination


def command(*args, cwd=None):
    return subprocess.run(args, cwd=cwd, check=True, capture_output=True).stdout


def check_header(mbr):
    if len(mbr) != 512 or mbr[510:512] != b"\x55\xaa" or any(
        struct.unpack_from("<B3xII", mbr, 450 + index * 16) != expected
        for index, expected in enumerate(PARTITIONS)
    ):
        raise ValueError("想定外のパーティション構成です。")


def unpack_os(source, work):
    with lzma.open(source, "rb") as image:
        check_header(image.read(512))
        image.seek(0)
        for name, count in (("header", PARTITIONS[0][1]), ("boot", PARTITIONS[0][2]), ("root", PARTITIONS[1][2])):
            left = count * 512
            with (work / name).open("xb") as output:
                while left:
                    data = image.read(min(CHUNK, left))
                    if not data:
                        raise ValueError("OSイメージが途中で終了しました。")
                    output.write(data)
                    left -= len(data)
        if image.read(1):
            raise ValueError("OSイメージの末尾に余分なデータがあります。")


def boot_files(work, extras):
    boot = work / "boot"
    config = command("mtype", "-i", boot, "::config.txt")
    for setting in (b"dtparam=i2c_arm=on", b"dtparam=spi=on"):
        if config.splitlines().count(b"#" + setting) != 1:
            raise ValueError(f"起動設定を確認できません。{setting.decode('ascii')}")
        config = config.replace(b"#" + setting, setting)
    files = {"config.txt": config, **extras}
    for name, data in files.items():
        path = work / name
        path.write_bytes(data)
        command("mcopy", "-o", "-i", boot, path, "::" + name)
        if command("mtype", "-i", boot, "::" + name) != data:
            raise ValueError(f"ブート領域の照合失敗: {name}")
    if b"root=PARTUUID=69e3a714-02" not in command("mtype", "-i", boot, "::cmdline.txt"):
        raise ValueError("起動先の指定が不正です。")
    for name in ("bootcode.bin", "start.elf", "kernel7.img", "initramfs7", "bcm2710-rpi-3-b.dtb",
                 "start4.elf", "fixup4.dat", "kernel8.img", "initramfs8", "bcm2711-rpi-4-b.dtb"):
        if not command("mtype", "-i", boot, "::" + name):
            raise ValueError(f"Pi 3B/4B の起動ファイルがありません: {name}")
    command("fsck.fat", "-n", boot)


def install_packages(app, cache, *extra):
    vendor = app / "vendor"
    modules = vendor / "usr/lib/python3/dist-packages"
    modules.mkdir(parents=True)
    sources = (Path(__file__).parent / "raspi/motor.sha256", *extra)
    packages = "".join(file.read_text(encoding="utf-8") for file in sources)
    (app / "packages.sha256").write_text(packages, encoding="utf-8")
    for line in packages.splitlines():
        sha, url = line.split()
        package = fetch(url, sha, cache)
        if package.name.endswith("-none-any.whl"):
            with zipfile.ZipFile(package) as archive:
                archive.extractall(modules)
        elif package.suffix == ".deb":
            # パッケージの管理スクリプトを実行せず、アプリ専用の場所にライブラリと著作権表示を保持。
            command("dpkg-deb", "-x", package, vendor)
        else:
            raise ValueError(f"未対応の依存ファイル: {package.name}")


def install_root(work, app, files, links, batch):
    root = work / "root"
    def read(name):
        return command("debugfs", "-R", f"cat /{name}", root)

    for name, data in files.items():
        local = work / name.replace("/", "_")
        local.write_bytes(data)
        local.chmod(0o644)
        batch.append(f"write {local.name} /{name}")
    for name, target in links.items():
        batch.append(f"symlink /{name} {target}")
    for path in [app, *sorted(app.rglob("*"))]:
        relative = path.relative_to(work).as_posix()
        name = path.relative_to(work / "stage").as_posix()
        if not re.fullmatch(r"[\w+=.,:@/~-]+", name):
            raise ValueError(f"不正なファイル名: {name}")
        if path.is_symlink():
            target = os.readlink(path)
            if not re.fullmatch(r"[\w+=.,:@/~-]+", target):
                raise ValueError(f"不正なリンク先: {name}")
            batch.append(f"symlink /{name} {target}")
        elif path.is_dir():
            batch.append(f"mkdir /{name}")
        else:
            path.chmod(0o644)
            batch.append(f"write {relative} /{name}")
    (work / "debugfs.txt").write_text("\n".join(batch) + "\n", encoding="utf-8")
    # debugfs は個別コマンド失敗時にも終了コード0を返すため、ファイルを全件読み戻す。
    command("debugfs", "-w", "-f", "debugfs.txt", root, cwd=work)
    for name, data in files.items():
        if read(name) != data or b"Inode:" not in command("debugfs", "-R", "stat /" + name, root):
            raise ValueError(f"OS設定の照合失敗: {name}")
    for name, target in links.items():
        if f'"{target}"'.encode() not in command("debugfs", "-R", "stat /" + name, root):
            raise ValueError(f"自動起動設定の照合失敗: {name}")
    (work / "verify").mkdir()
    command("debugfs", "-R", f"rdump /{app.relative_to(work / 'stage').as_posix()} verify", root, cwd=work)
    for src in app.rglob("*"):
        dst = work / "verify" / app.name / src.relative_to(app)
        if src.is_symlink():
            good = dst.is_symlink() and os.readlink(src) == os.readlink(dst)
        elif src.is_dir():
            good = dst.is_dir()
        else:
            good = dst.is_file() and digest(src) == digest(dst)
        if not good:
            raise ValueError(f"Linux領域の照合失敗: {src.relative_to(app)}")
    command("e2fsck", "-fn", root)


def publish(work, output, manifest, *, sources, replace=False):
    output.parent.mkdir(parents=True, exist_ok=True)
    checksum = output.with_suffix(".img.sha256")
    with tempfile.TemporaryDirectory(dir=output.parent) as scratch:
        tmp = Path(scratch) / output.name
        sha = hashlib.sha256()
        with tmp.open("xb") as out:
            for part in ("header", "boot", "root"):
                with (work / part).open("rb") as data:
                    while block := data.read(CHUNK):
                        out.write(block)
                        sha.update(block)
        if digest(tmp) != sha.hexdigest():
            raise ValueError("全体イメージの再読込でSHA-256が一致しません。")
        (Path(scratch) / checksum.name).write_text(f"{sha.hexdigest()}  {output.name}\n", encoding="ascii")
        info = json.loads(manifest.read_text(encoding="utf-8"))
        info["image_sha256"] = sha.hexdigest()
        # 生成物に固有の記録は PC 側だけに置く。検証に失敗したら既存の記録も更新しない。
        info["build"] = {"source_sha256": sources, "image_mtime_ns": tmp.stat().st_mtime_ns,
                         "guide_sha256": digest(work / "PIECAR.TXT")}
        tmp.with_suffix(".manifest.json").write_text(
            json.dumps(info, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        shutil.copyfile(work / "PIECAR.TXT", tmp.with_suffix(".txt"))
        metadata(tmp)
        # 本体は最後に置く。書き込み中のロック等で置換できない場合は照合ファイルも元に戻す。
        saved = {}
        try:
            for path in (tmp.with_suffix(".manifest.json"), tmp.with_suffix(".txt"), Path(scratch) / checksum.name):
                target = output.parent / path.name
                if replace and target.exists():
                    previous = path.with_name(path.name + ".old")
                    os.link(target, previous)
                    os.replace(path, target)
                    saved[target] = previous
                else:
                    os.link(path, target)
                    saved[target] = None
            (os.replace if replace else os.link)(tmp, output)
        except OSError:
            for target, previous in saved.items():
                if previous:
                    os.replace(previous, target)
                else:
                    target.unlink()
            raise
        print(f"[OK] {output}\nSHA-256: {sha.hexdigest()}")


def destination(aidiy, product):
    if product not in PRODUCTS:
        raise ValueError("PieCar の機種を確認してください。")
    return aidiy / "bin" / product / (product + ".img")


def checked_manifest(image):
    """再利用、全体照合、SD 書き込みで共通の機種・プロトコル検査。"""
    checksum = image.with_suffix(".img.sha256")
    manifest = image.with_suffix(".manifest.json")
    for file in (image, checksum, manifest):
        if file.is_symlink() or not file.is_file():
            raise ValueError(f"{file.name} を確認できません。frontend_robo/{image.stem} で "
                             "python _build.py を実行してください。")
    if image.stat().st_size != IMAGE_BYTES or checksum.stat().st_size > 256 or manifest.stat().st_size > 65536:
        raise ValueError("起動イメージまたは照合ファイルのサイズが不正です。")
    try:
        info = json.loads(manifest.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise ValueError("イメージの照合ファイルが壊れています。") from error
    if not isinstance(info, dict):
        raise ValueError("イメージの照合ファイルが不正です。")
    sha = info.get("image_sha256")
    if (image.stem not in PRODUCTS or info.get("product") != image.stem or info.get("base_sha256") != SHA
            or info.get("format") != PRODUCTS[image.stem]
            or not isinstance(sha, str) or not re.fullmatch("[a-f0-9]{64}", sha)
            or checksum.read_text(encoding="utf-8").strip() != f"{sha}  {image.name}"):
        raise ValueError("イメージの機種または照合情報が一致しません。")
    if image.stem == "piecar_direct":
        expected = direct_protocol()
        if any(info.get(k) != v for k, v in expected.items()):
            reason = ("プロトコル情報がありません" if not expected.keys() <= info.keys()
                      else "プロトコルが一致しません")
            raise ValueError(
                f"既存の Direct 起動イメージの{reason}。必要な仕様は {expected['protocol']} {expected['version']} です。"
                "frontend_robo で python _build.py --target piecar-direct を実行してください。"
            )
    return info


def metadata(image):
    """書き込み時は媒体を開く前に、この照合値とイメージ本体の全バイトを比較する。"""
    return checked_manifest(image)["image_sha256"]


def verify(image, *, sources=None, quick=False):
    info = checked_manifest(image)
    expected = info["image_sha256"]
    if sources is not None:
        record = info.get("build")
        if not isinstance(record, dict) or record.get("source_sha256") != sources:
            raise ValueError("ソースが変更されたか、ビルドの成功記録がありません。")
        guide = image.with_suffix(".txt")
        if (not guide.is_file() or guide.is_symlink() or digest(guide) != record.get("guide_sha256")):
            raise ValueError("起動イメージの説明ファイルが不足または変更されています。")
        if quick and image.stat().st_mtime_ns != record.get("image_mtime_ns"):
            raise ValueError("起動イメージの更新日時が変わりました。")
    with image.open("rb") as src:
        check_header(src.read(512))
        if quick:
            print(f"[OK] ソース変更なし。検証済みの起動イメージを再利用します: {image}")
            return
        src.seek(0)
        if hashlib.file_digest(src, "sha256").hexdigest() != expected:
            raise ValueError("起動イメージの SHA-256 が一致しません。")
    print(f"[OK] 検証済み: {image}\nSHA-256: {expected}")


def prepare_tools(work, cache):
    # WSL の最小構成にない FAT ツールは、Ubuntu amd64 用の検証済みパッケージを
    # 一時領域に展開する。ディストリビューションへのインストールは行わない。
    required = ("dpkg-deb", "debugfs", "e2fsck", "mtype", "mcopy", "fsck.fat")
    if platform.machine() == "x86_64" and shutil.which("dpkg-deb") and platform.freedesktop_os_release()["ID"] == "ubuntu":
        tools = work / "tools"
        for name, package, sha in (
            ("mcopy", "m/mtools/mtools_4.0.43-1build1_amd64.deb",
             "deb50411c17b001c2400dd8a0146f39d12070a2fe5e92d734b1c6d0e73119262"),
            ("fsck.fat", "d/dosfstools/dosfstools_4.2-1.1build1_amd64.deb",
             "ace1ecc42b4d842f8e7a931933824a626dcdb7d4916470833f330ccad82afd63"),
        ):
            if not shutil.which(name):
                deb = fetch("https://archive.ubuntu.com/ubuntu/pool/main/" + package, sha, cache)
                command("dpkg-deb", "-x", deb, tools)
        if tools.is_dir():
            os.environ["PATH"] = f"{tools}/usr/bin:{tools}/usr/sbin:{tools}/sbin:" + os.environ["PATH"]
    for tool in required:
        if not shutil.which(tool):
            raise RuntimeError(f"{tool} がありません。Linux / WSL の dpkg, e2fsprogs, mtools, dosfstools を確認してください。")


def build(entry, aidiy, product, *, check=False, replace=False):
    output = destination(aidiy, product)
    if output.parent.resolve() != output.parent.absolute():
        raise ValueError(f"起動イメージの出力先にリンクがあります: {output.parent}")
    existing = False
    for ext in (".img", ".img.sha256", ".manifest.json", ".txt"):
        file = output.with_suffix(ext)
        if file.is_symlink() or (file.exists() and not file.is_file()):
            raise ValueError(f"出力先が通常ファイルではありません: {file}")
        existing |= file.exists()
    sources = source_digest(entry)
    if check:
        verify(output, sources=sources)
        return
    if existing and not replace:
        try:
            verify(output, sources=sources, quick=True)
            return
        except (ValueError, FileNotFoundError) as exc:
            reason = str(exc).split("。", 1)[0]
            print(f"[INFO] {reason}。{product} の起動イメージを再作成します。", flush=True)
    create_image(entry, aidiy, output, sources, replace=existing)


def wsl_download_environment():
    """Windows のプロキシをこの WSL 子プロセスにだけ渡す。URL は引数やログに出さない。"""
    env = dict(os.environ)
    names = [key for key in env if key.upper() in {"HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "ALL_PROXY"}]
    if names:
        selected = {key.casefold() for key in names}
        entries = [entry for entry in env.get("WSLENV", "").split(":")
                   if entry and entry.split("/", 1)[0].casefold() not in selected]
        env["WSLENV"] = ":".join(entries + [f"{key}/u" for key in names])
    return env


def create_image(entry, aidiy, output, sources, *, replace):
    product = output.stem
    if os.name == "nt":
        if not shutil.which("wsl.exe"):
            raise RuntimeError("wsl.exe がありません。起動用 SD イメージの新規作成には WSL と Linux ディストリビューションが必要です。")

        def wslpath(file):
            return command("wsl.exe", "--exec", "wslpath", "-a", "-u", str(file)).decode("utf-8").strip()

        args = ["wsl.exe", "--exec", "python3", "-B", "-X", "utf8", wslpath(entry), "--aidiy", wslpath(aidiy)]
        if replace:
            args.append("--replace")
        subprocess.run(args, check=True, env=wsl_download_environment())
        verify(output, sources=sources)
        return
    from _build_sd import prepare
    cache = aidiy / "chache"
    with tempfile.TemporaryDirectory(prefix=product + "-") as scratch:
        work = Path(scratch)
        prepare_tools(work, cache / "piecar-sd")
        source = fetch(BASE, SHA, cache)
        print(f"{product} 用に検証済みの公式 OS を展開しています。", flush=True)
        unpack_os(source, work)
        print("ブート・Linux 領域を作成し、ファイルを照合しています。", flush=True)
        manifest = prepare(work, cache / "piecar-sd")
        if source_digest(entry) != sources:
            raise ValueError("ビルド中にソースが変更されました。もう一度実行してください。")
        print("起動イメージを出力し、読み戻しています。", flush=True)
        publish(work, output, manifest, sources=sources, replace=replace)


