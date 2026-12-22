"""既に書き込み済みの Direct 専用 bootfs に、指定PCの初回設定を加える。"""
import argparse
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

SD = Path(__file__).resolve().parent
ROBO = SD.parents[1]
PC = Path.home() / ".aidiy/frontend_robo"
# 3B用の説明書を収録した初回配布カードでも登録情報を残して更新できるようにする。
INITIAL_MARKER = "21db43a77173872846bad8f25ce6dbd5206186ca25eb6dc4c5242ca4d6492f89"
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


def windows_info(letter):
    if sys.platform != "win32" or not re.fullmatch("[A-Za-z]", letter):
        raise ValueError("WindowsのSDドライブ文字を指定してください")
    ps = r"""
$ErrorActionPreference='Stop'
$vol=Get-Volume -DriveLetter '@'
$part=Get-Partition -DriveLetter '@'
$disk=Get-Disk -Number $part.DiskNumber
if ($vol.DriveType -ne 'Removable' -or $vol.FileSystemLabel -ne 'bootfs' -or
    $vol.FileSystem -ne 'FAT32' -or $disk.IsBoot -or $disk.IsSystem -or
    $disk.BusType -notin @('SD','MMC','USB') -or $part.PartitionNumber -ne 1 -or
    $part.Offset -ne 8388608 -or $part.Size -ne 536870912) {throw 'Unexpected SD'}
$adapters=@(Get-NetAdapter -IncludeHidden | Where-Object {
  $_.InterfaceDescription -like 'Microsoft Wi-Fi Direct Virtual Adapter*' -or
  ($_.Status -eq 'Up' -and $_.NdisPhysicalMedium -eq 9)
})
ConvertTo-Json -Compress -InputObject @($adapters | ForEach-Object {$_.MacAddress})
""".replace("'@'", "'" + letter.upper() + "'")
    result = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", ps],
                            timeout=120, capture_output=True, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    return {addr.lower().replace("-", ":") for addr in json.loads(result.stdout) if addr}


def boot_line(boot):
    marker = (SD / "PIECAR.TXT").read_bytes().replace(b"\r\n", b"\n")
    found = (boot / "PIECAR.TXT").read_bytes().replace(b"\r\n", b"\n")
    if found != marker and sha256(found).hexdigest() != INITIAL_MARKER:
        raise ValueError("対象がこの版のDirectカードではありません")
    original = (boot / "cmdline.txt").read_bytes()
    line = original.decode("ascii").strip()
    if not re.fullmatch(r"console=serial0,115200 console=tty1 root=PARTUUID=[0-9a-fA-F]{8}-02 "
                        r"rootfstype=ext4 fsck.repair=yes rootwait(?: resize)?", line):
        raise ValueError("起動設定を確認してください。既存設定は変更していません")
    return original, line


def programs():
    files = {name: (SD.parent / "raspi" / name).read_bytes() for name in
             ("serve.py", "start-direct.py", "direct_radio.py", "direct-ip.sh", "pair-p2p.sh")}
    files.update({name: (ROBO / "piecar/raspi" / name).read_bytes() for name in
                  ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py")})
    return {name: data.replace(b"\r\n", b"\n") for name, data in files.items()}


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


def update_connection(boot, pc):
    """このPCで初回設定を完了したカードのみ。鍵、無線の登録、走行モードを変更しない。"""
    original, line = boot_line(boot)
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
    stage.mkdir()
    for name, data in programs().items():
        exclusive(stage / name, data)
    exclusive(stage / "PIECAR.TXT", (SD / "PIECAR.TXT").read_bytes().replace(b"\r\n", b"\n"))
    exclusive(stage / "update.sh", (SD / "update.sh").read_bytes().replace(b"\r\n", b"\n"))
    exclusive(stage / "CMDLINE.BAK", original)
    schedule(boot, stage, original, line, BOOT_ARGS.replace("AIDIYDIR/firstboot.sh", stage.name + "/update.sh"))
    return stage


def prepare(boot, pc, peers, country, drive=False, openssl=None):
    original, line = boot_line(boot)
    if not peers or any(not re.fullmatch(r"(?:[0-9a-f]{2}:){5}[0-9a-f]{2}", peer) for peer in peers):
        raise ValueError("このPCのWi-Fi Directアダプターを確認してください")
    if not re.fullmatch(r"[A-Z]{2}", country):
        raise ValueError("無線の国設定を指定してください")
    settings = json.loads((pc / "piecar_direct.json").read_text(encoding="utf-8-sig"))
    if (settings.get("name") != "AiDiy PieCar Wi-Fi" or settings.get("address") != "172.31.250.1"
            or settings.get("port") != 18473 or settings.get("certificate") != "piecar-direct-cert.pem"
            or settings.get("tokenFile") != "piecar-direct-token.txt"):
        raise ValueError("カスタム設定を検出したため、変更を中止しました")
    cert, token = pc / settings["certificate"], pc / settings["tokenFile"]
    stage = boot / "AIDIYDIR"
    if any(item.exists() for item in (cert, token, stage, boot / "cmdline.new")):
        raise FileExistsError("既存の認証情報または初期設定があります。上書きしません")
    openssl = openssl or shutil.which("openssl") or r"C:\Program Files\Git\mingw64\bin\openssl.exe"
    if not Path(openssl).is_file():
        raise FileNotFoundError("OpenSSLがありません")
    files = programs()
    files["firstboot.sh"] = (SD / "firstboot.sh").read_bytes()
    files["wpa.conf"] = (
        "ctrl_interface=/run/aidiy-direct-wpa\nupdate_config=1\n"
        f"country={country}\ndevice_name=AiDiy PieCar Wi-Fi\ndevice_type=1-0050F204-1\n"
        "config_methods=virtual_push_button physical_push_button\n"
        "p2p_go_intent=15\npersistent_reconnect=1\n"
    ).encode("ascii")
    files["peers.txt"] = ("\n".join(sorted(peers)) + "\n").encode("ascii")
    files["direct.conf"] = (
        "[Unit]\nAfter=NetworkManager.service\nStartLimitIntervalSec=0\n"
        "[Service]\nRestart=on-failure\nRestartSec=6\nExecStart=\n"
        "ExecStart=/usr/bin/python3 -B /opt/aidiy/piecar-direct/start-direct.py --managed-radio "
        "--radio wlan0 --cert /etc/aidiy/piecar-direct/cert.pem --key /etc/aidiy/piecar-direct/key.pem "
        "--token-file /etc/aidiy/piecar-direct/token.txt" + (" --drive" if drive else "") + "\n"
    ).encode("ascii")
    stage.mkdir()
    for name, data in files.items():
        exclusive(stage / name, data.replace(b"\r\n", b"\n"))
    exclusive(stage / "CMDLINE.BAK", original)
    # 秘密鍵の出力先は対象SDのみ。標準出力、コマンド引数、PCの設定には鍵の内容を渡さない。
    subprocess.run([str(openssl), "req", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256",
                    "-x509", "-nodes", "-days", "3650", "-sha256", "-subj", "/CN=aidiy-piecar",
                    "-addext", "subjectAltName=DNS:aidiy-piecar",
                    "-keyout", str(stage / "key.pem"), "-out", str(stage / "cert.pem")],
                   check=True, timeout=45, capture_output=True)
    ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(stage / "cert.pem", stage / "key.pem")
    exclusive(stage / "token.txt", (secrets.token_urlsafe(32) + "\n").encode("ascii"))
    exclusive(cert, (stage / "cert.pem").read_bytes())
    exclusive(token, (stage / "token.txt").read_bytes())
    schedule(boot, stage, original, line, BOOT_ARGS)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--drive-letter", required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--country")
    mode.add_argument("--update-connection", action="store_true", help="設定済みカードのプログラムと案内だけを更新")
    parser.add_argument("--drive", action="store_true", help="V4.0の実車制御を許可。自動発進なし")
    args = parser.parse_args()
    try:
        if args.update_connection and args.drive:
            parser.error("接続プログラムの更新時は走行設定を変更できません")
        peers = windows_info(args.drive_letter)
        boot = Path(args.drive_letter + ":/")
        if args.update_connection:
            update_connection(boot, PC)
            print("[OK] 認証設定を維持して、Directの接続プログラム更新を準備しました。")
        else:
            prepare(boot, PC, peers, args.country, args.drive)
            print("[OK] Direct用の接続設定・認証情報・起動設定を配置しました。")
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"[NG] {exc}\n")
