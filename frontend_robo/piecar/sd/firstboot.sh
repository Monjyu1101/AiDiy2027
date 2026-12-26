#!/bin/sh
# PCで準備した専用SDに限って一度だけ実行。実行中は無線待ち受けやモーター起動をしない。
set -eu
umask 077
boot=/boot/firmware
src=$boot/AIDIYDIR
app=/opt/aidiy/piecar-wifi
cfg=/etc/aidiy/piecar-wifi
unit=aidiy-piecar-wifi.service
cd "$src"
test -d "$app/vendor"
test -f "/etc/systemd/system/$unit"
grep -q '^AiDiy PieCar Control ' "$boot/PIECAR.TXT"
printf 'Direct setup started\n' >"$boot/PIECAR.LOG"
trap 'printf "setup failed\n" >>"$boot/PIECAR.LOG"; sync' EXIT
sha256sum --check --status FILES.SHA
grep -q ' --drive$' direct.conf
cp PIECAR.TXT "$boot/PIECAR.NEW"
cmp -s PIECAR.TXT "$boot/PIECAR.NEW"
install -d -m 700 "$cfg"
for file in cert.pem key.pem token.txt peers.txt wpa.conf update.pub; do
    if [ -f "$cfg/$file" ]; then
        cmp -s "$file" "$cfg/$file"
    else
        install -m 600 "$file" "$cfg/$file"
    fi
done
sed -n 's/^p2p_pref_chan=//p' wpa.conf >"$cfg/preferred.txt"
for file in serve.py start-direct.py direct_radio.py direct_runtime.py runtime.json direct_program.py direct_app.py direct_methods.py direct_modules.py robo_protocol.py robo_modules.py commands.json direct-ip.sh pair-p2p.sh piecar_control.py piecar_motor.py piecar_sensors.py piecar_lcd.py piecar_monitor.py piecar_devices.py piecar_history.py robo_log.py direct_dual.py direct_bluetooth.py piecar_gatt.py piecar_pairing.py piecar_camera.py piecar_stream.py PIECAR.TXT; do
    install -m 644 "$file" "$app/$file"
done
python3 -B - "$cfg" "$boot" <<'PY'
from pathlib import Path
import re, ssl, sys
cfg = Path(sys.argv[1])
ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(cfg/"cert.pem", cfg/"key.pem")
if not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", (cfg/"token.txt").read_text(encoding="ascii").strip()):
    raise ValueError("token file")
# 新品SDではinitramfsが領域拡張時にディスクIDを変更し、resizeを消す。
# 起動前のCMDLINE.BAKで上書きすると、再起動時にrootを発見できなくなる。
boot = Path(sys.argv[2])
original = Path("CMDLINE.BAK").read_text(encoding="ascii").strip()
live = (boot / "cmdline.txt").read_text(encoding="ascii").strip()
args = (" systemd.run=/boot/firmware/AIDIYDIR/firstboot.sh "
        "systemd.run_success_action=reboot systemd.run_failure_action=poweroff "
        "systemd.unit=kernel-command-line.target")
if not live.endswith(args):
    raise ValueError("missing firstboot arguments")
clean = live.removesuffix(args)
if original.endswith(" resize") and clean != original:
    root = r"root=PARTUUID=[0-9a-fA-F]{8}-02"
    current = re.search(root, clean)
    if current is None:
        raise ValueError("invalid root partition")
    original = re.sub(root, current.group(), original.removesuffix(" resize"), count=1)
if clean != original:
    raise ValueError("unexpected boot changes")
target = boot / "cmdline.new"
data = (clean + "\n").encode("ascii")
target.write_bytes(data)
if target.read_bytes() != data:
    raise OSError("boot readback failed")
PY
install -d -m 755 /etc/NetworkManager/conf.d "/etc/systemd/system/$unit.d"
printf '[keyfile]\nunmanaged-devices=interface-name:wlan0;interface-name:p2p-dev-wlan0;interface-name:p2p-wlan0-*\n' \
    >/etc/NetworkManager/conf.d/91-aidiy-direct.conf
install -m 644 direct.conf "/etc/systemd/system/$unit.d/10-pc.conf"
install -m 644 bluetooth.conf "/etc/systemd/system/$unit.d/20-bluetooth.conf"
printf 'Direct mode drive-v4\n' >>"$boot/PIECAR.LOG"
ln -sfn "../$unit" "/etc/systemd/system/multi-user.target.wants/$unit"
# 専用の無人端末。アカウントのパスワードやSSHは設定しない。
ln -sfn /dev/null /etc/systemd/system/userconfig.service
install -d /etc/cloud
touch /etc/cloud/cloud-init.disabled
sync
mv -f "$boot/PIECAR.NEW" "$boot/PIECAR.TXT"
mv -f "$boot/cmdline.new" "$boot/cmdline.txt"
sync
rm -f key.pem token.txt peers.txt
printf 'Direct setup complete\n' >>"$boot/PIECAR.LOG"
trap - EXIT
sync
