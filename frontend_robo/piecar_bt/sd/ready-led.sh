#!/bin/sh
# 対応機種のみ。ACTを3回点滅し、元のディスクアクセス表示に戻す。
set -eu
for led in /sys/class/leds/ACT /sys/class/leds/led0; do
    [ -w "$led/trigger" ] && [ -w "$led/brightness" ] || continue
    old=$(sed -n 's/.*\[\([^]]*\)\].*/\1/p' "$led/trigger")
    [ -n "$old" ] || continue
    [ "$led" = /sys/class/leds/ACT ] || [ "$old" = mmc0 ] || continue
    level=$(cat "$led/brightness")
    restore() {
        echo "$level" > "$led/brightness"
        echo "$old" > "$led/trigger"
    }
    trap restore EXIT
    trap 'exit 0' INT TERM
    echo none > "$led/trigger"
    for i in 1 2 3; do
        echo 1 > "$led/brightness"
        sleep 0.18
        echo 0 > "$led/brightness"
        sleep 0.18
    done
    break
done
