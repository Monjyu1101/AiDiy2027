#!/bin/sh
# Authorize one explicitly selected Windows peer for up to two minutes.
set -eu
[ "$#" -eq 2 ] || { echo 'usage: pair-p2p.sh WLAN_INTERFACE WINDOWS_P2P_MAC' >&2; exit 2; }
iface=$1 peer=$2
case "$iface" in ''|*[!a-zA-Z0-9_-]*) exit 2;; esac
printf '%s\n' "$peer" | grep -Eq '^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$' || exit 2
wpa() { wpa_cli -i "$iface" "$@"; }
ok() { result=$(wpa "$@"); [ "$result" = OK ] || { printf '%s\n' "$result" >&2; exit 1; }; }
ok p2p_connect "$peer" pbc auth persistent go_intent=15
trap 'wpa p2p_stop_find >/dev/null 2>&1 || :; wpa p2p_cancel >/dev/null 2>&1 || :' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
ok p2p_listen 120
echo 'Windowsで対象のWi-Fi Direct機器をペアリングしてください。待受120秒。'
# Do not cancel successful formation; this script does not remove any group.
n=0
while [ "$n" -lt 120 ]; do
    if iw dev | awk -v prefix="p2p-$iface-" '$1=="Interface"{intf=$2} $1=="type" && $2=="P2P-GO" && index(intf,prefix)==1 {found=1} END{exit !found}'; then
        trap - EXIT
        wpa p2p_stop_find >/dev/null
        exit 0
    fi
    n=$((n + 1))
    sleep 1
done
echo 'Wi-Fi Direct グループができませんでした。' >&2
exit 1
