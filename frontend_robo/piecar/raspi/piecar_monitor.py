"""PieCar の液晶表示プログラム。BT は直接使用し、Direct は PC で車載アプリに組み込む。
ハードウェアや外部ライブラリには依存せず、240×240 の矩形と文字だけを返す。
"""


def monitor(sensor, motion, power, mode):
    distance, lines = sensor[1:-1].split(",")
    cm = None if distance == "--" else float(distance)
    value = "--" if cm is None else f"{cm:.1f}" if cm < 99.95 else f"{min(cm, 999):.0f}"
    direction = {"F": "前進", "B": "後退", "T": "左折", "U": "右折",
                 "L": "左回転", "R": "右回転", "stop": "停止"}[motion]
    badge = {"drive-v4": "実車", "sensors-v4": "計測", "mock": "模擬",
             "unavailable": "異常", "idle": "待機"}[mode]
    # 色は固定側のパレット。黒線と白地は色に加えて 1 / 0 でも区別する。
    bg, panel, muted, white, mint, orange, black = range(7)
    alert = lines == "11111" or (cm is not None and 0 < cm <= 2)
    accent = orange if alert else mint if motion != "stop" else white
    draw = [
        ["r", 12, 12, 6, 21, mint],
        ["t", 26, 12, 3, white, "PieCar"],
        ["t", 182, 11, 2, orange if mode in ("mock", "unavailable") else mint, badge],
        ["r", 12, 43, 216, 2, panel],
        ["t", 167 - (len(value) * 36 - 6), 57, 6, orange if cm is not None and cm <= 2 else white, value],
        ["t", 182, 78, 3, muted, "cm"],
        ["t", 12, 115, 2, orange if lines == "11111" else muted, "LINE"],
        ["t", 207, 115, 2, muted, ">"],
    ]
    for index, bit in enumerate(lines):
        x = 12 + index * 44
        draw.extend([
            ["r", x, 136, 40, 32, orange if lines == "11111" else muted],
            ["r", x + 2, 138, 36, 28, {"1": black, "0": white, "-": panel}[bit]],
            ["t", x + 13, 142, 3, bg if bit == "0" else white, bit],
        ])
    draw.extend([
        ["r", 0, 180, 240, 60, panel],
        ["r", 0, 180, 5, 60, accent],
        ["t", 16, 194, 3, accent, direction],
        ["t", 171, 187, 2, muted, "PWM"],
        ["t", 174 if power >= 10 else 192, 209, 3, white, f"{power}%"],
    ])
    return draw
