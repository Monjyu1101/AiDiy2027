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
PC = Path.home() / ".aidiy/frontend_robo"
PROFILE = "piecar_direct.json"
CERT = "piecar-direct-cert.pem"
TOKEN = "piecar-direct-token.txt"
SIGNER = "piecar-direct-signing.pem"
MONITOR = "piecar-direct-monitor.json"
# 3B用の説明書を収録した初回配布カードでも登録情報を残して更新できるようにする。
INITIAL_MARKER = "21db43a77173872846bad8f25ce6dbd5206186ca25eb6dc4c5242ca4d6492f89"
PREVIOUS_MARKER = "dd2fc14c37fc4cbbf06776e01a6063af0ecbd1df608767a5af9e0e72727382b3"
PRE_LCD_MARKER = "2dd437e2aa2f68c2464afd422db05275df5d89dfb2eb75988d9fc30bda4d42b8"
# 旧版の無改造 config.txt のときだけ、次回の設定適用時に SPI0 を有効にする。
PRE_LCD_CONFIG = "f8a398f4c0c50d18d80adcff8cfb82334ec7882085d4388de0dfe453816cfd7d"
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


def boot_line(boot):
    marker = (SD / "PIECAR.TXT").read_bytes().replace(b"\r\n", b"\n")
    found = (boot / "PIECAR.TXT").read_bytes().replace(b"\r\n", b"\n")
    if found != marker and sha256(found).hexdigest() not in (INITIAL_MARKER, PREVIOUS_MARKER, PRE_LCD_MARKER):
        raise ValueError("対象がこの版のDirectカードではありません")
    original = (boot / "cmdline.txt").read_bytes()
    line = original.decode("ascii").strip()
    if not re.fullmatch(r"console=serial0,115200 console=tty1 root=PARTUUID=[0-9a-fA-F]{8}-02 "
                        r"rootfstype=ext4 fsck.repair=yes rootwait(?: resize)?", line):
        raise ValueError("起動設定を確認してください。既存設定は変更していません")
    return original, line


def programs():
    files = {name: (SD.parent / "raspi" / name).read_bytes() for name in
             ("serve.py", "start-direct.py", "direct_radio.py", "direct_program.py", "direct_app.py",
              "direct-ip.sh", "pair-p2p.sh")}
    files.update({name: (ROBO / "piecar/raspi" / name).read_bytes() for name in
                  ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py", "piecar_lcd.py")})
    return {name: data.replace(b"\r\n", b"\n") for name, data in files.items()}


def prepare_monitor(pc, certificate, openssl=None):
    """機器登録時に限り、標準の表示プログラムを PC に準備。手動の送信予約は上書きしない。"""
    tool = str(find_openssl(openssl))
    fmt = "piecar-direct-app-v1"
    device = sha256(certificate.replace(b"\r\n", b"\n")).hexdigest()
    files = (ROBO / "piecar/raspi/piecar_monitor.py", SD.parent / "raspi/direct_app.py")
    if any(p.is_symlink() or not p.is_file() for p in files) or (pc / SIGNER).is_symlink():
        raise ValueError("標準表示プログラムの配置を確認してください")
    source = b"\n".join(p.read_bytes().replace(b"\r\n", b"\n") for p in files)
    if not 0 < len(source) <= 32768:
        raise ValueError("標準表示プログラムのサイズが不正です")
    compile(source.decode("utf-8"), "direct_app.py", "exec")
    digest = sha256(source).hexdigest()
    # 初回配布は版1。別途 --stage で導入済みの新しい版を巻き戻さない。
    with tempfile.TemporaryDirectory(dir=pc) as tmp:
        message = Path(tmp) / "message"
        exclusive(message, f"{fmt}\n{device}\n1\n{digest}\n".encode("ascii"))
        signature = subprocess.run(
            [tool, "pkeyutl", "-sign", "-rawin", "-inkey", pc / SIGNER, "-in", message],
            capture_output=True, check=True, timeout=15, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)
        ).stdout
        if len(signature) != 64:
            raise ValueError("標準表示プログラムの署名に失敗しました")
        info = dict(v=1, sha=digest, size=len(source), sig=base64.b64encode(signature).decode("ascii"))
        record = dict(format=fmt, device=device, info=info, data=base64.b64encode(source).decode("ascii"))
        target = pc / MONITOR
        if target.is_symlink():
            raise ValueError("標準表示プログラムの保存先を確認してください")
        exclusive(Path(tmp) / MONITOR, (json.dumps(record) + "\n").encode("ascii"))
        os.replace(Path(tmp) / MONITOR, target)


def schedule(boot, stage, original, line, args):
    config = boot / "config.txt"
    if config.is_file():
        data = config.read_bytes()
        if sha256(data).hexdigest() == PRE_LCD_CONFIG:
            exclusive(stage / "SPI.OLD", data)
            exclusive(stage / "SPI.NEW", data.replace(b"#dtparam=spi=on", b"dtparam=spi=on"))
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


def channel_config(channel):
    if channel is None:
        return b""
    if type(channel) is not int or channel not in (1, 6, 11):
        raise ValueError("Wi-Fi Directのチャンネルは1、6、11のいずれかを指定してください")
    return (f"p2p_listen_reg_class=81\np2p_listen_channel={channel}\n"
            f"p2p_oper_reg_class=81\np2p_oper_channel={channel}\n").encode("ascii")


def service_config(drive):
    if type(drive) is not bool:
        raise ValueError("走行設定が不正です")
    return (
        "[Unit]\nAfter=NetworkManager.service\nStartLimitIntervalSec=0\n"
        "[Service]\nRestart=on-failure\nRestartSec=6\nExecStart=\n"
        "ExecStart=/usr/bin/python3 -B /opt/aidiy/piecar-direct/start-direct.py --managed-radio "
        "--radio wlan0 --cert /etc/aidiy/piecar-direct/cert.pem --key /etc/aidiy/piecar-direct/key.pem "
        "--token-file /etc/aidiy/piecar-direct/token.txt" + (" --drive" if drive else "") + "\n"
    ).encode("ascii")


def update_connection(boot, pc, channel=None, *, drive=None):
    """認証済みカードを更新。走行モードは明示された場合に限り変更する。"""
    original, line = boot_line(boot)
    radio = channel_config(channel)
    service = None if drive is None else service_config(drive)
    first = boot / "AIDIYDIR"
    public = (pc / "piecar-direct-cert.pem").read_bytes()
    if (not public.startswith(b"-----BEGIN CERTIFICATE-----")
            or (first / "cert.pem").read_bytes() != public
            or "Direct setup complete" not in (boot / "PIECAR.LOG").read_text(encoding="ascii").splitlines()
            or any((first / name).exists() for name in ("key.pem", "token.txt", "peers.txt"))
            or (boot / "cmdline.new").exists() or (boot / "PIECAR.NEW").exists()):
        raise ValueError("初回設定完了済みのこのPCのDirectカードを確認してください")
    stage = next((p for i in range(1, 100) if not (p := boot / f"AIDIYU{i:02d}").exists()), None)
    if stage is None:
        raise FileExistsError("更新用フォルダを作成できません")
    key = update_public_key(pc)
    stage.mkdir()
    exclusive(stage / "update.pub", key)
    for name, data in programs().items():
        exclusive(stage / name, data)
    exclusive(stage / "PIECAR.TXT", (SD / "PIECAR.TXT").read_bytes().replace(b"\r\n", b"\n"))
    exclusive(stage / "update.sh", (SD / "update.sh").read_bytes().replace(b"\r\n", b"\n"))
    if radio:
        exclusive(stage / "CHANNEL.CFG", radio)
    if service is not None:
        exclusive(stage / "direct.conf", service)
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
    history = pc / "piecar_direct_history"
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


def prepare(boot, pc, peers, country, drive=False, openssl=None, *, channel=None, archive_existing=False):
    original, line = boot_line(boot)
    check_peers(peers)
    if not re.fullmatch(r"[A-Z]{2}", country):
        raise ValueError("無線の国設定を指定してください")
    previous = pc_identity(pc, archive_existing)
    stage = boot / "AIDIYDIR"
    if stage.exists() or (boot / "cmdline.new").exists():
        raise FileExistsError("既存の初期設定があります。上書きしません")
    openssl = find_openssl(openssl)
    files = programs()
    files["firstboot.sh"] = (SD / "firstboot.sh").read_bytes()
    files["wpa.conf"] = (
        "ctrl_interface=/run/aidiy-direct-wpa\nupdate_config=1\n"
        f"country={country}\ndevice_name=AiDiy PieCar Wi-Fi\ndevice_type=1-0050F204-1\n"
        "config_methods=virtual_push_button physical_push_button\n"
        "p2p_go_intent=15\npersistent_reconnect=1\n"
    ).encode("ascii") + channel_config(channel)
    files["peers.txt"] = ("\n".join(sorted(peers)) + "\n").encode("ascii")
    files["direct.conf"] = service_config(drive)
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--drive-letter", required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--country")
    mode.add_argument("--update-connection", action="store_true", help="登録と認証を維持して更新。走行設定は指定時のみ変更")
    parser.add_argument("--channel", type=int, choices=(1, 6, 11), help="専用P2Pの待機・動作チャンネル。省略時は変更しない")
    motion = parser.add_mutually_exclusive_group()
    motion.add_argument("--drive", dest="drive", action="store_true", help="V4.0の実センサーと手動走行を有効にする。自動発進なし")
    motion.add_argument("--mock", dest="drive", action="store_false", help="模擬モードに設定。モーターと実センサーは使用しない")
    parser.set_defaults(drive=None)
    parser.add_argument("--archive-existing", action="store_true", help="PCの以前の認証情報を退避し、新しいカードに切り替える")
    args = parser.parse_args()
    try:
        if args.update_connection and args.archive_existing:
            parser.error("更新時は認証情報を変更できません")
        peers = windows_info(args.drive_letter)
        boot = Path(args.drive_letter + ":/")
        if args.update_connection:
            update_connection(boot, PC, args.channel, drive=args.drive)
            print("[OK] 登録を維持してDirect版の更新を準備しました。")
        else:
            prepare(boot, PC, peers, args.country, args.drive is True, channel=args.channel, archive_existing=args.archive_existing)
            print("[OK] Direct用の接続設定・認証情報・起動設定を配置しました。")
        if args.drive:
            print("実車用です。初回は車輪を浮かせ、車載映像・センサー・停止動作を確認してください。")
        elif not args.update_connection or args.drive is False:
            print("模擬モードです。実センサー取得と実走行は行いません。")
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"[NG] {exc}\n")
