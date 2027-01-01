"""車載アプリの入口。配布時に機器別の変換関数と結合する。"""
import json
import sys


機器一覧 = {
    "操縦部": 操縦部, "前方距離計": 前方距離計, "床面センサー": 床面センサー,
    "車体": 車体, "車載カメラ": 車載カメラ, "液晶": 液晶,
    "マイク": マイク, "スピーカー": スピーカー,
}


def adjust(sensor, motion):
    # sensor は S距離cm,ライン5点#。取得できない値は -- と - で届く。
    # block は追加で禁止する方向（F/B/T/U/L/R）。pwm は上限で、増速や発進はできない。
    distance, lines = sensor[1:-1].split(",")
    note = "ライン未取得・微速" if "-" in lines else "ライン検出・微速" if "1" in lines else ""
    if distance != "--" and 0 < float(distance) <= 2:
        note = "前方2cm以内"
    return {"block": "", "pwm": 100, "note": note}


if __name__ == "__main__":
    print(json.dumps({"api": 2, "fps": 15, "quality": 70}), flush=True)
    for line in sys.stdin:
        request = json.loads(line)
        if "device" in request:
            translate = 機器一覧[request["device"]]
            value = translate(request["command"], request["params"], request["sample"])
            print(json.dumps({"data": value}, ensure_ascii=False, allow_nan=False), flush=True)
            continue
        sensor, motion = request["sensor"], request["motion"]
        response = adjust(sensor, motion)
        if "lcd" in request and "monitor" in globals():
            if "掲示板" in request:
                response["lcd"] = 描画(request["掲示板"], request["lcd"][1], monitor)
            else:
                response["lcd"] = monitor(sensor, motion, *request["lcd"])
        print(json.dumps(response, separators=(",", ":")), flush=True)
