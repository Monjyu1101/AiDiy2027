"""既に書き込み済みの Direct 専用 bootfs に、指定PCの初回設定を加える。"""
import argparse
import base64
from datetime import datetime
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import ssl
import subprocess
import sys
import tempfile

SD = Path(__file__).resolve().parent
ROBO = SD.parents[1]
sys.path.insert(0, str(SD.parent / "raspi"))
from device_bundle import build_application, programs
from direct_program import FORMAT
PC = Path.home() / ".aidiy/frontend_robo"
PROFILE = "piecar.json"
CERT = "piecar-wifi-cert.pem"
TOKEN = "piecar-wifi-token.txt"
SIGNER = "piecar-wifi-signing.pem"
MONITOR = "piecar-wifi-monitor-v2.json"
BOOT_ARGS = ("systemd.run=/boot/firmware/AIDIYDIR/firstboot.sh "
             "systemd.run_success_action=reboot systemd.run_failure_action=poweroff "
             "systemd.unit=kernel-command-line.target")


def exclusive(file, data):
    with open(file, "xb", opener=lambda path, flags: os.open(path, flags, 0o600)) as stream:
        stream.write(data)
        stream.flush()
        os.fsync(stream.fileno())
    if file.read_bytes() != data:
        raise OSError("カードの読み戻しが一致しません")


def windows_info(letter=None, *, expected_disk=None):
    """書き込み前はPC側だけ、書き込み後はマウントされたカードも検査する。"""
    if sys.platform != "win32" or (letter is not None and not re.fullmatch("[A-Za-z]", letter)):
        raise ValueError("WindowsのSDドライブ文字を指定してください")
    ps = "$ErrorActionPreference='Stop'\n"
    if letter is not None:
        ps += r"""
$vol=Get-Volume -DriveLetter '@'
$part=Get-Partition -DriveLetter '@'
$disk=Get-Disk -Number $part.DiskNumber
if ($vol.DriveType -ne 'Removable' -or $vol.FileSystemLabel -ne 'bootfs' -or
    $vol.FileSystem -ne 'FAT32' -or $disk.IsBoot -or $disk.IsSystem -or
    $disk.BusType -notin @('SD','MMC','USB') -or $part.PartitionNumber -ne 1 -or
    $part.Offset -ne 8388608 -or $part.Size -ne 536870912) {throw 'Unexpected SD'}
""".replace("'@'", "'" + letter.upper() + "'")
    if expected_disk is not None:
        if letter is None or type(expected_disk) is not int or not 0 <= expected_disk < 65536:
            raise ValueError("対象ディスクが不正です")
        ps += f"if ($part.DiskNumber -ne {expected_disk}) {{throw 'Different SD'}}\n"
    ps += r"""
$adapters=@(Get-NetAdapter -IncludeHidden | Where-Object {
  $_.InterfaceDescription -like 'Microsoft Wi-Fi Direct Virtual Adapter*' -or
  ($_.Status -eq 'Up' -and $_.NdisPhysicalMedium -eq 9)
})
ConvertTo-Json -Compress -InputObject @($adapters | ForEach-Object {$_.MacAddress})
"""
    result = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", ps],
                            timeout=120, capture_output=True, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    peers = {addr.lower().replace("-", ":") for addr in json.loads(result.stdout) if addr}
    check_peers(peers)
    return peers


# 統合直前の登録済みカードの製品・基板・OS 見出し。新規作成には使わない。
V3_HEADER = "4ea34c3f53ff9ee2ee38568d9277fbbbea3c322b25610704b4ab1dbbbc48ecf1"

def boot_line(boot, *, updating=False):
    # 製品・機種の見出しと OS のビルド情報を照合する。操作案内の改訂は機種変更ではない。
    marker = (SD / "PIECAR.TXT").read_text(encoding="utf-8").split("\n\n", 1)[0]
    found, _, body = (boot / "PIECAR.TXT").read_text(encoding="utf-8").partition("\n\n")
    registered = updating and sha256(found.encode("utf-8")).hexdigest() == V3_HEADER
    if (not (found == marker or registered) or not body.strip()
            or (boot / "issue.txt").read_bytes() != (SD / "issue.txt").read_bytes().replace(b"\r\n", b"\n")):
        raise ValueError("対象の製品・機種またはOSがDirect専用カードと一致しません")
    original = (boot / "cmdline.txt").read_bytes()
    line = original.decode("ascii").strip()
    if not re.fullmatch(r"console=serial0,115200 console=tty1 root=PARTUUID=[0-9a-fA-F]{8}-02 "
                        r"rootfstype=ext4 fsck.repair=yes rootwait(?: resize)?", line):
        raise ValueError("起動設定を確認してください。既存設定は変更していません")
    return original, line


def prepare_monitor(pc, certificate, openssl=None):
    """機器登録時に限り、標準の表示プログラムを PC に準備。手動の送信予約は上書きしない。"""
    tool = str(find_openssl(openssl))
    fmt = FORMAT
    device = sha256(certificate.replace(b"\r\n", b"\n")).hexdigest()
    if (pc / SIGNER).is_symlink():
        raise ValueError("標準表示プログラムの配置を確認してください")
    source = build_application(monitor=True)
    digest = sha256(source).hexdigest()
    # 第4版で測距サーボの絶対角度指定に対応。手動の送信予約と分けて署名する。
    version = 4
    with tempfile.TemporaryDirectory(dir=pc) as tmp:
        message = Path(tmp) / "message"
        exclusive(message, f"{fmt}\n{device}\n{version}\n{digest}\n".encode("ascii"))
        signature = subprocess.run(
            [tool, "pkeyutl", "-sign", "-rawin", "-inkey", pc / SIGNER, "-in", message],
            capture_output=True, check=True, timeout=15, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)
        ).stdout
        if len(signature) != 64:
            raise ValueError("標準表示プログラムの署名に失敗しました")
        info = dict(v=version, sha=digest, size=len(source), sig=base64.b64encode(signature).decode("ascii"))
        record = dict(format=fmt, device=device, info=info, data=base64.b64encode(source).decode("ascii"))
        target = pc / MONITOR
        if target.is_symlink():
            raise ValueError("標準表示プログラムの保存先を確認してください")
        exclusive(Path(tmp) / MONITOR, (json.dumps(record) + "\n").encode("ascii"))
        os.replace(Path(tmp) / MONITOR, target)


def schedule(boot, stage, original, line, args):
    checksum = "".join(f"{sha256(item.read_bytes()).hexdigest()}  {item.name}\n"
                       for item in sorted(stage.iterdir()) if item.is_file())
    exclusive(stage / "FILES.SHA", checksum.encode("ascii"))
    # 起動フラグは読み戻しが完了してから最後に有効化する。
    exclusive(boot / "cmdline.new", (line + " " + args + "\n").encode("ascii"))
    if (boot / "cmdline.txt").read_bytes() != original:
        raise ValueError("処理中に起動設定が変わったため、反映を中止しました")
    os.replace(boot / "cmdline.new", boot / "cmdline.txt")
    if (boot / "cmdline.txt").read_bytes() != (line + " " + args + "\n").encode("ascii"):
        raise OSError("起動設定の読み戻しが一致しません。SDを取り外さずに確認してください")


def connected_channel(interfaces):
    """SSID やアドレスは使わない。接続中のバンドとチャンネルが一意のときだけ採用する。"""
    def fields(names, value):
        return re.findall(rf"^[ \t]*(?:{names})[ \t]*[:：][ \t]*{value}[ \t]*\r?$",
                          interfaces, re.MULTILINE | re.IGNORECASE)

    bands = fields("Band|バンド|周波数帯", r"([0-9.]+)[ \t]*GHz")
    channels = fields("Channel|チャネル|チャンネル", r"([0-9]{1,3})")
    if len(bands) == len(channels) == 1:
        channel = int(channels[0])
        if ((bands[0] == "2.4" and 1 <= channel <= 11)
                or (bands[0] == "5" and channel in (36, 40, 44, 48))):
            return channel
    return None


def windows_channel():
    if sys.platform != "win32":
        return None
    try:
        result = subprocess.run(["netsh.exe", "wlan", "show", "interfaces"], timeout=6,
                                capture_output=True, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
        try:
            text = result.stdout.decode("utf-8")
        except UnicodeDecodeError:
            text = result.stdout.decode("cp932", errors="replace")
        return connected_channel(text)
    except (OSError, subprocess.SubprocessError):
        return None


def channel_config(channel, preferred=None):
    if channel is None:
        if preferred is None:
            return b""
        if type(preferred) is not int or preferred not in (*range(1, 12), 36, 40, 44, 48):
            raise ValueError("PCの優先チャンネルを確認してください")
        # 探索用の listen チャンネルと通信時の優先候補は別。候補外でも交渉できる。
        return f"p2p_pref_chan={81 if preferred <= 11 else 115}:{preferred}\n".encode("ascii")
    if type(channel) is not int or channel not in (1, 6, 11):
        raise ValueError("Wi-Fi Directのチャンネルは1、6、11のいずれかを指定してください")
    return (f"p2p_listen_reg_class=81\np2p_listen_channel={channel}\n"
            f"p2p_oper_reg_class=81\np2p_oper_channel={channel}\n").encode("ascii")


def service_config():
    return (
        "[Unit]\nAfter=NetworkManager.service\nStartLimitIntervalSec=0\n"
        "[Service]\nRestart=on-failure\nRestartSec=6\nExecStart=\n"
        "ExecStart=/usr/bin/python3 -B /opt/aidiy/piecar-wifi/start-direct.py --managed-radio "
        "--radio wlan0 --cert /etc/aidiy/piecar-wifi/cert.pem --key /etc/aidiy/piecar-wifi/key.pem "
        "--token-file /etc/aidiy/piecar-wifi/token.txt --drive\n"
    ).encode("ascii")


def bluetooth_packages(cache=None):
    """Wi-Fi 専用だったカードに、新しいイメージと同じ検証済み BLE 用ライブラリを追加する。"""
    from sd_image import fetch
    cache = cache or Path.home() / ".aidiy/chache/piecar-sd"
    entries = (ROBO / "piecar/raspi/bluetooth.sha256").read_text(encoding="ascii").splitlines()
    files = {}
    for index, entry in enumerate(entries):
        digest, url = entry.split()
        package = fetch(url, digest, cache)
        if package.suffix not in (".whl", ".deb"):
            raise ValueError("BT 用依存ファイルの形式が不正です")
        files[f"BT{index:02d}{package.suffix}"] = package.read_bytes()
    return files


def update_connection(boot, pc, channel=None, *, drive=False, preferred=None):
    """認証済みカードを更新。実車制御の有効化には明示的な指定が必要。"""
    original, line = boot_line(boot, updating=True)
    radio = channel_config(channel, preferred)
    if type(drive) is not bool:
        raise ValueError("走行設定が不正です")
    first = boot / "AIDIYDIR"
    public = (pc / "piecar-wifi-cert.pem").read_bytes()
    if (not public.startswith(b"-----BEGIN CERTIFICATE-----")
            or (first / "cert.pem").read_bytes() != public
            or "Direct setup complete" not in (boot / "PIECAR.LOG").read_text(encoding="ascii").splitlines()
            or any((first / name).exists() for name in ("key.pem", "token.txt", "peers.txt"))
            or (boot / "cmdline.new").exists() or (boot / "PIECAR.NEW").exists()):
        raise ValueError("初回設定完了済みのこのPCのDirectカードを確認してください")
    stage = next((p for i in range(1, 100) if not (p := boot / f"AIDIYU{i:02d}").exists()), None)
    if stage is None:
        raise FileExistsError("更新用フォルダを作成できません")
    if not (pc / SIGNER).is_file():
        raise ValueError("車体の更新は初回設定に使ったPCで行ってください")
    key = update_public_key(pc)
    if (first / "update.pub").read_bytes() != key:
        raise ValueError("初回設定時と更新用の署名鍵が異なります")
    packages = bluetooth_packages()
    stage.mkdir()
    for name, data in packages.items():
        exclusive(stage / name, data)
    exclusive(stage / "bluetooth.conf", (SD / "bluetooth.conf").read_bytes().replace(b"\r\n", b"\n"))
    exclusive(stage / "update.pub", key)
    for name, data in programs().items():
        exclusive(stage / name, data)
    exclusive(stage / "PIECAR.TXT", (SD / "PIECAR.TXT").read_bytes().replace(b"\r\n", b"\n"))
    exclusive(stage / "update.sh", (SD / "update.sh").read_bytes().replace(b"\r\n", b"\n"))
    if radio:
        exclusive(stage / "CHANNEL.CFG", radio)
    if drive:
        exclusive(stage / "direct.conf", service_config())
    exclusive(stage / "CMDLINE.BAK", original)
    prepare_monitor(pc, public)
    schedule(boot, stage, original, line, BOOT_ARGS.replace("AIDIYDIR/firstboot.sh", stage.name + "/update.sh"))
    return stage


def check_peers(peers):
    if not peers or any(not re.fullmatch(r"(?:[0-9a-f]{2}:){5}[0-9a-f]{2}", peer) for peer in peers):
        raise ValueError("このPCのWi-Fi Directアダプターを確認してください")


def pc_identity(pc, archive_existing):
    if any((pc / name).is_symlink() for name in (PROFILE, CERT, TOKEN)):
        raise ValueError("PCの接続設定にリンクが含まれています")
    data = (pc / PROFILE).read_bytes()
    settings = json.loads(data.decode("utf-8-sig"))
    if (not isinstance(settings, dict) or settings.get("name") != "AiDiy PieCar Wi-Fi"
            or settings.get("address") != "172.31.250.1" or settings.get("port") != 18473
            or settings.get("certificate") != CERT or settings.get("tokenFile") != TOKEN):
        raise ValueError("カスタム設定を検出したため、変更を中止しました")
    saved = {PROFILE: data}
    if (pc / CERT).exists() or (pc / TOKEN).exists():
        if not archive_existing:
            raise FileExistsError("既存の認証情報があります。上書きしません")
        if not all((pc / name).is_file() for name in (CERT, TOKEN)):
            raise ValueError("PCの証明書とトークンの両方が揃っていません。変更を中止しました")
        saved.update({name: (pc / name).read_bytes() for name in (CERT, TOKEN)})
    return saved


def find_openssl(openssl=None):
    openssl = openssl or shutil.which("openssl") or r"C:\Program Files\Git\mingw64\bin\openssl.exe"
    if not Path(openssl).is_file():
        raise FileNotFoundError("OpenSSLがありません")
    return openssl


def update_public_key(pc, openssl=None):
    """更新の署名鍵はPC専用。車体には検証用の公開鍵だけを渡す。"""
    tool = str(find_openssl(openssl))
    private = pc / SIGNER
    if private.is_symlink():
        raise ValueError("署名鍵の保存先を確認してください")
    options = dict(check=True, timeout=15, capture_output=True,
                   creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if not private.exists():
        with tempfile.TemporaryDirectory(dir=pc) as tmp:
            key = Path(tmp) / "signing.pem"
            subprocess.run([tool, "genpkey", "-algorithm", "ED25519", "-out", key], **options)
            key.chmod(0o600)
            os.link(key, private)
    pub = subprocess.run([tool, "pkey", "-in", private, "-pubout", "-outform", "DER"],
                         stdin=subprocess.DEVNULL, **options).stdout
    if len(pub) != 44 or not pub.startswith(bytes.fromhex("302a300506032b6570032100")):
        raise ValueError("Direct版の更新用署名鍵を確認してください")
    return pub


def archive_identity(pc, previous):
    if CERT not in previous:
        return
    history = pc / "piecar_history"
    if history.is_symlink():
        raise ValueError("認証情報の退避先を確認してください")
    history.mkdir(mode=0o700, exist_ok=True)
    backup = history / datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    backup.mkdir(mode=0o700)
    for name, data in previous.items():
        exclusive(backup / name, data)


def activate_identity(pc, previous, stage):
    # 起動設定の照合後にPCを切り替える。新旧の認証情報を混在させない。
    with tempfile.TemporaryDirectory(dir=pc) as tmp:
        folder = Path(tmp)
        for name, source in ((CERT, "cert.pem"), (TOKEN, "token.txt")):
            exclusive(folder / name, (stage / source).read_bytes())
            if name in previous:
                exclusive(folder / (name + ".old"), previous[name])
        if pc_identity(pc, True) != previous:
            raise ValueError("PCの接続設定が処理中に変更されました")
        changed = []
        try:
            for name in (CERT, TOKEN):
                if name in previous:
                    os.replace(folder / name, pc / name)
                else:
                    os.link(folder / name, pc / name)
                changed.append(name)
        except OSError:
            for name in changed:
                if name in previous:
                    os.replace(folder / (name + ".old"), pc / name)
                else:
                    (pc / name).unlink()
            raise


def add_pc(boot, pc, peers, preferred=None):
    """電源を切った車体の設定済み SD を、所有者が信頼する2台目のPCに挿して実行。"""
    from direct_radio import second_controller
    original, _ = boot_line(boot)
    check_peers(peers)
    channel_config(None, preferred)
    first = boot / "AIDIYDIR"
    target, pending = first / "PC2.JSON", first / "PC2.NEW"
    if (first.is_symlink() or (first / "cert.pem").is_symlink()
            or any((first / name).exists() for name in ("key.pem", "token.txt", "peers.txt"))
            or "Direct setup complete" not in (boot / "PIECAR.LOG").read_text(encoding="ascii").splitlines()
            or "--add-pc" not in (boot / "PIECAR.TXT").read_text(encoding="utf-8")
            or (boot / "cmdline.new").exists() or (boot / "PIECAR.NEW").exists()):
        raise ValueError("2台目に対応した設定済みカードを確認してください")
    if target.exists() or pending.exists() or target.is_symlink() or pending.is_symlink():
        raise FileExistsError("2台目の登録があります。上書きしません")
    previous = pc_identity(pc, False)
    cert = (first / "cert.pem").read_bytes()
    if not cert.startswith(b"-----BEGIN CERTIFICATE-----") or len(cert) > 16384:
        raise ValueError("車体の公開証明書を確認してください")
    ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT).load_verify_locations(cadata=cert.decode("ascii"))
    token = secrets.token_urlsafe(32).encode("ascii")
    entry = {"車体": sha256(cert).hexdigest(), "無線": sorted(peers),
             "照合値": sha256(token).hexdigest(), "優先チャンネル": preferred}
    data = (json.dumps(entry, ensure_ascii=False) + "\n").encode("utf-8")
    # トークンを一時的にもカードへ書き込まない。署名鍵と1台目の設定は変更しない。
    with tempfile.TemporaryDirectory(dir=pc) as tmp:
        stage = Path(tmp)
        exclusive(stage / "cert.pem", cert)
        exclusive(stage / "token.txt", token + b"\n")
        exclusive(pending, data)
        try:
            if (second_controller(stage / "cert.pem", pending) != entry
                    or (first / "cert.pem").read_bytes() != cert
                    or (boot / "cmdline.txt").read_bytes() != original):
                raise ValueError("2台目の登録を照合できません")
            activate_identity(pc, previous, stage)
            try:
                pending.rename(target)
            except OSError:
                for name, expected in ((TOKEN, token + b"\n"), (CERT, cert)):
                    if (pc / name).read_bytes() == expected:
                        (pc / name).unlink()
                raise
        finally:
            if pending.exists() and pending.read_bytes() == data:
                pending.unlink()
    if target.read_bytes() != data:
        raise OSError("2台目の登録の読み戻しが一致しません")


def prepare(boot, pc, peers, country, *, openssl=None, channel=None, preferred=None, archive_existing=False):
    original, line = boot_line(boot)
    check_peers(peers)
    if not re.fullmatch(r"[A-Z]{2}", country):
        raise ValueError("無線の国設定を指定してください")
    previous = pc_identity(pc, archive_existing)
    stage = boot / "AIDIYDIR"
    if stage.exists() or (boot / "cmdline.new").exists() or (boot / "PIECAR.NEW").exists():
        raise FileExistsError("既存の初期設定があります。上書きしません")
    openssl = find_openssl(openssl)
    files = programs()
    files["bluetooth.conf"] = (SD / "bluetooth.conf").read_bytes()
    files["firstboot.sh"] = (SD / "firstboot.sh").read_bytes()
    files["PIECAR.TXT"] = (SD / "PIECAR.TXT").read_bytes()
    files["wpa.conf"] = (
        "ctrl_interface=/run/aidiy-direct-wpa\nupdate_config=1\n"
        f"country={country}\ndevice_name=AiDiy PieCar Wi-Fi\ndevice_type=1-0050F204-1\n"
        "config_methods=virtual_push_button physical_push_button\n"
        "p2p_go_intent=15\npersistent_reconnect=1\n"
    ).encode("ascii") + channel_config(channel, preferred)
    files["peers.txt"] = ("\n".join(sorted(peers)) + "\n").encode("ascii")
    files["direct.conf"] = service_config()
    public = update_public_key(pc, openssl)
    archive_identity(pc, previous)
    stage.mkdir()
    exclusive(stage / "update.pub", public)
    for name, data in files.items():
        exclusive(stage / name, data.replace(b"\r\n", b"\n"))
    exclusive(stage / "CMDLINE.BAK", original)
    # 秘密鍵の出力先は対象SDのみ。標準出力、コマンド引数、PCの設定には鍵の内容を渡さない。
    subprocess.run([str(openssl), "req", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256",
                    "-x509", "-nodes", "-days", "3650", "-sha256", "-subj", "/CN=aidiy-piecar",
                    "-addext", "subjectAltName=DNS:aidiy-piecar",
                    "-keyout", str(stage / "key.pem"), "-out", str(stage / "cert.pem")],
                   check=True, timeout=45, capture_output=True,
                   creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(stage / "cert.pem", stage / "key.pem")
    exclusive(stage / "token.txt", (secrets.token_urlsafe(32) + "\n").encode("ascii"))
    prepare_monitor(pc, (stage / "cert.pem").read_bytes(), openssl)
    schedule(boot, stage, original, line, BOOT_ARGS)
    activate_identity(pc, previous, stage)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--drive-letter", required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--country", help="初回設定の国コード。実車用の --drive と一緒に指定")
    mode.add_argument("--update-connection", action="store_true", help="登録と認証を維持して更新。走行設定は指定時のみ変更")
    mode.add_argument("--add-pc", action="store_true", help="設定済みSDで、このPCを2台目の操作PCとして登録")
    parser.add_argument("--channel", type=int, choices=(1, 6, 11), help="2.4 GHz に固定する試験用。通常は省略して自動選択")
    parser.add_argument("--drive", action="store_true", help="V4.0のブート確認・実センサー・手動走行を有効にする。初回設定では必須")
    parser.add_argument("--archive-existing", action="store_true", help="PCの以前の認証情報を退避し、新しいカードに切り替える")
    args = parser.parse_args()
    try:
        if args.add_pc and (args.drive or args.archive_existing or args.channel is not None):
            parser.error("2台目の登録時に車体設定や既存の認証情報は変更できません")
        if not args.update_connection and not args.add_pc and not args.drive:
            parser.error("初回設定は実車用です。V4.0 の基板と配線を確認し、--drive を指定してください。")
        if args.update_connection and args.archive_existing:
            parser.error("更新時は認証情報を変更できません")
        peers = windows_info(args.drive_letter)
        boot = Path(args.drive_letter + ":/")
        preferred = windows_channel() if args.channel is None else None
        if args.add_pc:
            add_pc(boot, PC, peers, preferred)
            print("[OK] このPCを2台目に登録しました。車体を起動し、リモコンから接続してください。")
        elif args.update_connection:
            update_connection(boot, PC, args.channel, drive=args.drive, preferred=preferred)
            print("[OK] 登録を維持してDirect版の更新を準備しました。")
        else:
            prepare(boot, PC, peers, args.country, channel=args.channel, preferred=preferred,
                    archive_existing=args.archive_existing)
            print("[OK] Direct用の接続設定・認証情報・起動設定を配置しました。")
        if preferred is not None:
            print(f"接続交渉ではこのPCの {preferred}ch を優先します。")
        if args.drive:
            print("実車用です。車両ブート時に少し車輪が動きます。車載映像・センサー・停止動作を確認してください。")
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"[NG] {exc}\n")
