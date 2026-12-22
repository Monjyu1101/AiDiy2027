#!/bin/sh
# PCで準備した専用SDに限って一度だけ実行。実行中は無線待ち受けやモーター起動をしない。
set -eu
umask 077
boot=/boot/firmware
src=$boot/AIDIYDIR
app=/opt/aidiy/piecar-direct
cfg=/etc/aidiy/piecar-direct
unit=aidiy-piecar-direct.service
cd "$src"
test -d "$app/vendor"
test -f "/etc/systemd/system/$unit"
grep -q '^AiDiy PieCar Wi-Fi Direct' "$boot/PIECAR.TXT"
printf 'Direct setup started\n' >"$boot/PIECAR.LOG"
trap 'printf "setup failed\n" >>"$boot/PIECAR.LOG"; sync' EXIT
sha256sum --check --status FILES.SHA
install -d -m 700 "$cfg"
for file in cert.pem key.pem token.txt peers.txt wpa.conf; do
    if [ -f "$cfg/$file" ]; then
        cmp -s "$file" "$cfg/$file"
    else
        install -m 600 "$file" "$cfg/$file"
    fi
done
for file in serve.py start-direct.py direct_radio.py direct-ip.sh pair-p2p.sh piecar_control.py piecar_motor.py piecar_sensors.py; do
    install -m 644 "$file" "$app/$file"
done
python3 -B - "$cfg" <<'PY'
from pathlib import Path
import re, ssl, sys
cfg = Path(sys.argv[1])
ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(cfg/"cert.pem", cfg/"key.pem")
if not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", (cfg/"token.txt").read_text(encoding="ascii").strip()):
    raise ValueError("token file")
PY
install -d -m 755 /etc/NetworkManager/conf.d "/etc/systemd/system/$unit.d"
printf '[keyfile]\nunmanaged-devices=interface-name:wlan0;interface-name:p2p-dev-wlan0;interface-name:p2p-wlan0-*\n' \
    >/etc/NetworkManager/conf.d/91-aidiy-direct.conf
install -m 644 direct.conf "/etc/systemd/system/$unit.d/10-pc.conf"
ln -sfn "../$unit" "/etc/systemd/system/multi-user.target.wants/$unit"
# 専用の無人端末。アカウントのパスワードやSSHは設定しない。
ln -sfn /dev/null /etc/systemd/system/userconfig.service
install -d /etc/cloud
touch /etc/cloud/cloud-init.disabled
printf 'Direct setup complete\n' >>"$boot/PIECAR.LOG"
sync
cp CMDLINE.BAK "$boot/cmdline.new"
mv -f "$boot/cmdline.new" "$boot/cmdline.txt"
sync
rm -f key.pem token.txt peers.txt
trap - EXIT
sync
