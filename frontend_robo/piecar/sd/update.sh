#!/bin/sh
# 登録済みカードの更新。明示された場合にだけ実車制御を有効にする。
set -eu
umask 077
boot=/boot/firmware
app=/opt/aidiy/piecar-wifi
cfg=/etc/aidiy/piecar-wifi
unit=/etc/systemd/system/aidiy-piecar-wifi.service.d/10-pc.conf
cd "$(dirname "$0")"
test -d "$app/vendor"
grep -Eq '^AiDiy PieCar (Wi-Fi Direct|Control) ' "$boot/PIECAR.TXT"
grep -qx 'Direct setup complete' "$boot/PIECAR.LOG"
cmp -s "$boot/AIDIYDIR/cert.pem" "$cfg/cert.pem"
printf 'Direct update started\n' >>"$boot/PIECAR.LOG"
trap 'printf "update failed\n" >>"$boot/PIECAR.LOG"; sync' EXIT
sha256sum --check --status FILES.SHA
sh -n direct-ip.sh
sh -n pair-p2p.sh
python3 -B - "$cfg" "$unit" "$app/vendor" <<'PY'
from pathlib import Path
import json, re, sys, subprocess, zipfile
from robo_assets import read_assets
read_assets(Path("assets.json").read_bytes())
for name in ("commands.json", "runtime.json"):
    json.loads(Path(name).read_text(encoding="utf-8"))
for name in ("start-direct.py", "core.py", "update.py", "direct_radio.py", "direct_runtime.py", "direct_program.py", "direct_app.py", "serve.py",
             "robo_protocol.py", "robo_modules.py", "robo_assets.py", "direct_methods.py", "direct_modules.py", "direct_pilot.py",
             "piecar_control.py", "piecar_motor.py", "piecar_sensors.py", "piecar_lcd.py", "piecar_monitor.py", "piecar_devices.py", "piecar_history.py", "robo_log.py",
             "direct_dual.py", "direct_bluetooth.py", "piecar_gatt.py", "piecar_pairing.py", "piecar_camera.py", "piecar_stream.py"):
    compile(Path(name).read_bytes(), name, "exec")
checked = {entry.split("  ", 1)[1] for entry in Path("FILES.SHA").read_text(encoding="ascii").splitlines()}
for name in ("direct.conf", "update.pub", "PC-RADIO.JSON"):
    if Path(name).exists() != (name in checked):
        raise ValueError("invalid update manifest")
cfg = Path(sys.argv[1])
public = Path("update.pub").read_bytes()
if len(public) != 44 or not public.startswith(bytes.fromhex("302a300506032b6570032100")):
    raise ValueError("invalid update public key")
if (cfg / "update.pub").exists() and (cfg / "update.pub").read_bytes() != public:
    raise ValueError("different update public key")
if Path("direct.conf").is_file():
    old = Path(sys.argv[2]).read_bytes()
    base = old.removesuffix(b"\n").removesuffix(b" --drive")
    if (not base.endswith(b"--token-file /etc/aidiy/piecar-wifi/token.txt")
            or old not in (base + b"\n", base + b" --drive\n")
            or Path("direct.conf").read_bytes() != base + b" --drive\n"):
        raise ValueError("unexpected service changes")
# 登録し直す場合も PC A の証明書、BT、既存の無線登録、PC B を変えない。
if "PC-RADIO.JSON" in checked:
    from hashlib import sha256
    request = Path("PC-RADIO.JSON")
    if request.is_symlink() or request.stat().st_size > 4096:
        raise ValueError("invalid radio registration")
    item = json.loads(request.read_text(encoding="utf-8"))
    if (not isinstance(item, dict) or item.keys() != {"車体", "無線", "開始候補"}
            or item["車体"] != sha256((cfg / "cert.pem").read_bytes()).hexdigest()
            or not isinstance(item["無線"], list) or not 1 <= len(item["無線"]) <= 32):
        raise ValueError("invalid radio registration")
    candidate = item["開始候補"]
    if candidate is not None and (type(candidate) is not int or candidate not in (*range(1, 12), 36, 40, 44, 48)):
        raise ValueError("invalid initial channel")
    addresses = (cfg / "peers.txt").read_text(encoding="ascii").lower().splitlines() + item["無線"]
    if not all(type(addr) is str and re.fullmatch(r"(?:[0-9a-f]{2}:){5}[0-9a-f]{2}", addr)
               and not int(addr[:2], 16) & 1 and addr != "00:00:00:00:00:00" for addr in addresses):
        raise ValueError("invalid PC radio address")
    for target, text in (("peers.txt.new", "\n".join(sorted(set(addresses))) + "\n"),
                         ("first-channel.new", str(candidate or 0) + "\n")):
        out = cfg / target
        out.write_bytes(text.encode("ascii"))
        if out.read_bytes() != text.encode("ascii"):
            raise OSError("radio registration")
# 登録と鍵だけを維持する。旧 SD の固定チャンネル、優先候補、P2P IP 割当設定を消す。
source = (cfg / "wpa.conf").read_bytes()
keep = re.sub(rb"(?m)^(?:p2p_(?:(?:listen|oper)_(?:reg_class|channel)|pref_chan)|ip_addr_(?:go|start|end|mask))=[^\n]*\n?", b"", source)
target = cfg / "wpa.conf.new"
target.write_bytes(keep)
if target.read_bytes() != keep:
    raise OSError("radio settings")
# manifest の対象だけを展開し、deb の保守スクリプトは実行しない。ライセンスも保持。
vendor = Path(sys.argv[3])
for name in sorted(checked):
    if re.fullmatch(r"BT[0-9]{2}\.deb", name):
        subprocess.run(["dpkg-deb", "-x", name, vendor], check=True)
    elif re.fullmatch(r"BT[0-9]{2}\.whl", name):
        with zipfile.ZipFile(name) as package:
            package.extractall(vendor / "usr/lib/python3/dist-packages")
for name in ("PIL", "dbus_next"):
    if not (vendor / "usr/lib/python3/dist-packages" / name / "__init__.py").is_file():
        raise OSError("missing Bluetooth package")
PY
set -- start-direct.py core.py update.py direct_radio.py direct_runtime.py runtime.json direct_program.py direct_app.py direct_methods.py direct_modules.py direct_pilot.py robo_protocol.py robo_modules.py robo_assets.py commands.json assets.json direct-ip.sh pair-p2p.sh serve.py piecar_control.py piecar_motor.py piecar_sensors.py piecar_lcd.py piecar_monitor.py piecar_devices.py piecar_history.py robo_log.py direct_dual.py direct_bluetooth.py piecar_gatt.py piecar_pairing.py piecar_camera.py piecar_stream.py PIECAR.TXT
for file do
    install -m 644 "$file" "$app/$file.new"
    cmp -s "$file" "$app/$file.new"
done
bt_unit="$(dirname "$unit")/20-bluetooth.conf"
install -m 644 bluetooth.conf "$bt_unit.new"
cmp -s bluetooth.conf "$bt_unit.new"
install -m 600 update.pub "$cfg/update.pub.new"
cmp -s update.pub "$cfg/update.pub.new"
if [ -f direct.conf ]; then
    install -m 644 direct.conf "$unit.new"
    cmp -s direct.conf "$unit.new"
fi
cp PIECAR.TXT "$boot/PIECAR.NEW"
cmp -s PIECAR.TXT "$boot/PIECAR.NEW"
sync
for file do
    mv -f "$app/$file.new" "$app/$file"
done
mv -f "$boot/PIECAR.NEW" "$boot/PIECAR.TXT"
mv -f "$cfg/update.pub.new" "$cfg/update.pub"
mv -f "$bt_unit.new" "$bt_unit"
if [ -f direct.conf ]; then
    mv -f "$unit.new" "$unit"
    printf 'Direct mode drive-v4\n' >>"$boot/PIECAR.LOG"
fi
mv -f "$cfg/wpa.conf.new" "$cfg/wpa.conf"
if [ -f PC-RADIO.JSON ]; then
    mv -f "$cfg/peers.txt.new" "$cfg/peers.txt"
    mv -f "$cfg/first-channel.new" "$cfg/first-channel"
    printf 'Direct PC radio refreshed\n' >>"$boot/PIECAR.LOG"
fi
rm -f "$cfg/preferred.txt"
printf 'Direct channel automatic\n' >>"$boot/PIECAR.LOG"
sync
cp CMDLINE.BAK "$boot/cmdline.new"
cmp -s CMDLINE.BAK "$boot/cmdline.new"
mv -f "$boot/cmdline.new" "$boot/cmdline.txt"
rm -f PC-RADIO.JSON
printf 'Direct update complete\n' >>"$boot/PIECAR.LOG"
trap - EXIT
sync
