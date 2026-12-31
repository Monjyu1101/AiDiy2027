"""PieCar の液晶表示プログラム。BT は直接使用し、Direct は PC で車載アプリに組み込む。
ハードウェアや外部ライブラリには依存せず、240×240 の矩形・文字・カメラ枠・音声グラフを返す。
"""


def _title(x, y, brand, text):
    """既存 SD でも AiDiy PieCar を描けるよう、固定フォントの P・C に線を補う。"""
    return [
        ["t", x, y, 2, brand, "PiCi"],
        ["r", x + 8, y + 6, 2, 8, brand],  # A の右脚
        ["r", x + 24, y, 2, 14, brand],    # D の両端
        ["r", x + 34, y + 2, 2, 10, brand],
        ["r", x + 48, y + 4, 2, 8, brand],  # y の下端はベースラインより下
        ["r", x + 50, y + 12, 6, 2, brand],
        ["r", x + 56, y + 4, 2, 12, brand],
        ["r", x + 48, y + 16, 8, 2, brand],
        ["t", x + 68, y, 2, text, "PieCar"],
    ]


# 待機時は固定側の静止画だけを保持し、計測値や直前の操縦指令を出さない。
STANDBY = [
    ["r", 0, 0, 240, 240, 7],
    *_title(51, 62, 9, 9),
    ["r", 36, 96, 168, 2, 8],
    ["t", 74, 119, 4, 9, "待機"],
]


def monitor(sensor, motion, power, mode, transport=None, mic=None, speaker=None, eyes=None, wheels=True):
    if mode == "idle":
        return STANDBY
    distance, lines = sensor[1:-1].split(",")
    cm = None if distance == "--" else float(distance)
    value = "--" if cm is None else f"{cm:.1f}" if cm < 99.95 else f"{min(cm, 999):.0f}"
    direction = {"F": "前進", "B": "後退", "T": "左折", "U": "右折",
                 "L": "左回転", "R": "右回転", "stop": "停止"}[motion]
    badge = {"drive-v4": "実車", "sensors-v4": "計測", "mock": "模擬",
             "unavailable": "異常"}[mode]
    # 「模擬」「計測」「異常」は接続方式で隠さない。右端は他の行と 12 px で統一。
    badge_x, badge_y, scale = 182, 11, 2
    if mode == "drive-v4" and transport in ("BT", "Wi-Fi"):
        badge = transport
        scale = 3 if badge == "BT" else 2
        badge_x, badge_y = 228 - (len(badge) * 6 - 1) * scale, 22 - 7 * scale // 2
    # 色は固定側のパレット。黒線と白地は色に加えて 1 / 0 でも区別する。
    bg, panel, muted, white, mint, orange, black = range(7)
    alert = lines == "11111" or (cm is not None and 0 < cm <= 2)
    accent = orange if alert else mint if motion != "stop" else white
    command = f"{power}%"
    background = ["r", 0, 180, 240, 60, panel]
    if transport in ("BT", "Wi-Fi") and mode == "drive-v4" and (mic is not None or speaker is not None):
        background = ["a", 0, 180, mic, speaker, panel]
    draw = [
        *_title(12, 14, mint, white),
        ["t", badge_x, badge_y, scale, orange if mode in ("mock", "unavailable") else mint, badge],
        ["r", 12, 43, 216, 2, panel],
    ]
    if eyes and mode != "unavailable":
        return draw + [
            ["e", 0, 46, 240, 132, eyes],
            background,
            ["r", 0, 180, 5, 60, accent],
            ["t", 16, 188, 4, mint, "自律"],
            ["t", 179 - len(direction) * 12, 185, 2, accent, direction],
            ["t", 179 - len(command) * 9, 212, 3, white, command] if wheels else
            ["t", 153, 212, 3, orange, "OFF"],
        ]
    draw.extend([
        # 左は車載映像。距離は右の領域で中央、単位は接続方式と同じ右端にそろえる。
        ["v", 12, 49, 96, 60, panel],
        ["t", 172 - (len(value) * 6 - 1) * 2, 54, 4, orange if cm is not None and cm <= 2 else white, value],
        ["t", 206, 89, 2, muted, "cm"],
        ["t", 12, 115, 2, orange if lines == "11111" else muted, "LINE"],
        ["t", 207, 115, 2, muted, ">"],
        # 5 点の枠を共有して、固定側が受け取れる 32 命令以内に収める。
        ["r", 12, 136, 216, 32, orange if lines == "11111" else muted],
    ])
    for index, bit in enumerate(lines):
        x = 12 + index * 44
        draw.extend([
            ["r", x + 2, 138, 36, 28, {"1": black, "0": white, "-": panel}[bit]],
            ["t", x + 13, 142, 3, bg if bit == "0" else white, bit],
        ])
    draw.extend([
        background,
        ["r", 0, 180, 5, 60, accent],
        ["t", 16, 194, 3, accent, direction],
        ["t", 180, 184, 2, muted, "速度"] if wheels else ["t", 177, 184, 3, orange, "OFF"],
        ["t", 228 - 18 * len(command), 209, 3, white, command],
    ])
    return draw
