"""車載アプリ。PCが送る版には BT と共通の monitor 関数が先頭に付く。"""
import json
import sys


def adjust(sensor, motion):
    # sensor は S距離cm,ライン5点#。取得できない値は -- と - で届く。
    # block は追加で禁止する方向（F/B/T/U/L/R）。pwm は上限で、増速や発進はできない。
    distance, lines = sensor[1:-1].split(",")
    note = "ライン全点黒" if lines == "11111" else ""
    if distance != "--" and 0 < float(distance) <= 2:
        note = "前方2cm以内"
    return {"block": "", "pwm": 31, "note": note}


if __name__ == "__main__":
    print(json.dumps({"api": 1, "fps": 15, "quality": 70}), flush=True)
    for line in sys.stdin:
        request = json.loads(line)
        sensor, motion = request["sensor"], request["motion"]
        response = adjust(sensor, motion)
        if "lcd" in request and "monitor" in globals():
            response["lcd"] = monitor(sensor, motion, *request["lcd"])
        print(json.dumps(response, separators=(",", ":")), flush=True)
