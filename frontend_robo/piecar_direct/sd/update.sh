#!/bin/sh
# 登録済みカードの更新。明示された場合にだけ走行モードを変更する。
set -eu
umask 077
boot=/boot/firmware
app=/opt/aidiy/piecar-direct
cfg=/etc/aidiy/piecar-direct
unit=/etc/systemd/system/aidiy-piecar-direct.service.d/10-pc.conf
cd "$(dirname "$0")"
test -d "$app/vendor"
grep -q '^AiDiy PieCar Wi-Fi Direct' "$boot/PIECAR.TXT"
grep -qx 'Direct setup complete' "$boot/PIECAR.LOG"
cmp -s "$boot/AIDIYDIR/cert.pem" "$cfg/cert.pem"
printf 'Direct update started\n' >>"$boot/PIECAR.LOG"
trap 'printf "update failed\n" >>"$boot/PIECAR.LOG"; sync' EXIT
sha256sum --check --status FILES.SHA
sh -n direct-ip.sh
sh -n pair-p2p.sh
python3 -B - "$cfg" "$unit" <<'PY'
from pathlib import Path
import re, sys
for name in ("start-direct.py", "direct_radio.py", "direct_program.py", "direct_app.py", "serve.py",
             "piecar_control.py", "piecar_motor.py", "piecar_sensors.py", "piecar_lcd.py"):
    compile(Path(name).read_bytes(), name, "exec")
checked = {entry.split("  ", 1)[1] for entry in Path("FILES.SHA").read_text(encoding="ascii").splitlines()}
for name in ("CHANNEL.CFG", "direct.conf", "update.pub"):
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
    choices = (base + b"\n", base + b" --drive\n")
    if (not base.endswith(b"--token-file /etc/aidiy/piecar-direct/token.txt")
            or old not in choices or Path("direct.conf").read_bytes() not in choices):
        raise ValueError("unexpected service changes")
# チャンネルを明示したときだけ変更する。登録済みグループ・鍵を含む設定はPi内だけで扱う。
channel = Path("CHANNEL.CFG")
if channel.is_file():
    requested = channel.read_bytes()
    if not re.fullmatch(rb"p2p_listen_reg_class=81\np2p_listen_channel=(1|6|11)\n"
                        rb"p2p_oper_reg_class=81\np2p_oper_channel=\1\n", requested):
        raise ValueError("invalid channel")
    source = (cfg / "wpa.conf").read_bytes()
    keep = re.sub(rb"(?m)^p2p_(?:listen|oper)_(?:reg_class|channel)=[^\n]*\n?", b"", source)
    target = cfg / "wpa.conf.new"
    target.write_bytes(requested + keep)
    if target.read_bytes() != requested + keep:
        raise OSError("radio settings")
PY
set -- start-direct.py direct_radio.py direct_program.py direct_app.py direct-ip.sh pair-p2p.sh serve.py piecar_control.py piecar_motor.py piecar_sensors.py piecar_lcd.py PIECAR.TXT
for file do
    install -m 644 "$file" "$app/$file.new"
    cmp -s "$file" "$app/$file.new"
done
install -m 600 update.pub "$cfg/update.pub.new"
cmp -s update.pub "$cfg/update.pub.new"
if [ -f direct.conf ]; then
    install -m 644 direct.conf "$unit.new"
    cmp -s direct.conf "$unit.new"
fi
cp PIECAR.TXT "$boot/PIECAR.NEW"
cmp -s PIECAR.TXT "$boot/PIECAR.NEW"
if grep -Fq '  SPI.NEW' FILES.SHA && ! cmp -s SPI.NEW "$boot/config.txt"; then
    cmp -s SPI.OLD "$boot/config.txt"
    cp SPI.NEW SPI.TMP
    cmp -s SPI.NEW SPI.TMP
    mv -f SPI.TMP "$boot/config.txt"
fi
sync
for file do
    mv -f "$app/$file.new" "$app/$file"
done
mv -f "$boot/PIECAR.NEW" "$boot/PIECAR.TXT"
mv -f "$cfg/update.pub.new" "$cfg/update.pub"
if [ -f direct.conf ]; then
    mv -f "$unit.new" "$unit"
    if grep -q ' --drive$' direct.conf; then
        printf 'Direct mode drive-v4\n' >>"$boot/PIECAR.LOG"
    else
        printf 'Direct mode mock\n' >>"$boot/PIECAR.LOG"
    fi
fi
if [ -f CHANNEL.CFG ]; then
    mv -f "$cfg/wpa.conf.new" "$cfg/wpa.conf"
    printf 'Direct channel configured\n' >>"$boot/PIECAR.LOG"
fi
sync
cp CMDLINE.BAK "$boot/cmdline.new"
cmp -s CMDLINE.BAK "$boot/cmdline.new"
mv -f "$boot/cmdline.new" "$boot/cmdline.txt"
printf 'Direct update complete\n' >>"$boot/PIECAR.LOG"
trap - EXIT
sync
