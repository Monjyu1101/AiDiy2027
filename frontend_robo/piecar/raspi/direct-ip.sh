#!/bin/sh
# For the explicitly selected Pi P2P-GO interface only. No DNS, route, NAT or general LAN server.
set -eu
[ "$#" -eq 1 ] || { echo 'usage: direct-ip.sh P2P_GO_INTERFACE' >&2; exit 2; }
iface=$1
case "$iface" in ''|*[!a-zA-Z0-9_-]*) exit 2;; esac
[ "$(id -u)" -eq 0 ] || { echo 'IP/DHCP configuration needs root.' >&2; exit 2; }
command -v dnsmasq >/dev/null
iw dev "$iface" info | grep -Eq '^[[:space:]]*type P2P-GO[[:space:]]*$' || { echo 'P2P-GO is required' >&2; exit 1; }
[ -z "$(ip -o -4 addr show dev "$iface" scope global)" ] || { echo 'Interface already has IPv4 configuration' >&2; exit 1; }
[ -z "$(ip -4 route show exact 172.31.250.0/24)" ] || { echo 'PieCar subnet is already in use' >&2; exit 1; }
ip -4 addr add 172.31.250.1/24 dev "$iface"
pid=
cleanup() {
    if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || :; wait "$pid" 2>/dev/null || :; fi
    ip -4 addr del 172.31.250.1/24 dev "$iface" 2>/dev/null || :
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
dnsmasq --conf-file=/dev/null --no-daemon --port=0 --interface="$iface" --bind-dynamic \
    --dhcp-authoritative --dhcp-broadcast --log-facility=- \
    --dhcp-range=172.31.250.20,172.31.250.29,255.255.255.0,5m \
    --dhcp-option=3 --dhcp-option=6 --leasefile-ro &
pid=$!
wait "$pid"
