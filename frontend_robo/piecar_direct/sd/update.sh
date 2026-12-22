#!/bin/sh
# 設定済みカードのプログラムと案内を更新する。登録内容・走行モードは保持する。
set -eu
umask 077
boot=/boot/firmware
app=/opt/aidiy/piecar-direct
cfg=/etc/aidiy/piecar-direct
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
python3 -B - <<'PY'
from pathlib import Path
for name in ("start-direct.py", "direct_radio.py", "serve.py", "piecar_control.py", "piecar_motor.py", "piecar_sensors.py"):
    compile(Path(name).read_bytes(), name, "exec")
PY
set -- start-direct.py direct_radio.py direct-ip.sh pair-p2p.sh serve.py piecar_control.py piecar_motor.py piecar_sensors.py PIECAR.TXT
for file do
    install -m 644 "$file" "$app/$file.new"
    cmp -s "$file" "$app/$file.new"
done
cp PIECAR.TXT "$boot/PIECAR.NEW"
cmp -s PIECAR.TXT "$boot/PIECAR.NEW"
sync
for file do
    mv -f "$app/$file.new" "$app/$file"
done
mv -f "$boot/PIECAR.NEW" "$boot/PIECAR.TXT"
sync
cp CMDLINE.BAK "$boot/cmdline.new"
cmp -s CMDLINE.BAK "$boot/cmdline.new"
mv -f "$boot/cmdline.new" "$boot/cmdline.txt"
printf 'Direct update complete\n' >>"$boot/PIECAR.LOG"
trap - EXIT
sync
