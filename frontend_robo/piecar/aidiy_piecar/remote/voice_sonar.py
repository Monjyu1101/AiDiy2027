"""停止中の測距の仕様。通信とサーボ制御はPC側に限定する。"""

import json
import re


LIMIT = 30
ANGLE = {"type": "integer", "minimum": -LIMIT, "maximum": LIMIT}
TOOL = {
    "type": "function", "name": "piecar_sonar", "strict": True,
    "description": (
        "車輪を止め、超音波距離計をソナーのように振って距離を測る。左−30度から右＋30度まで、"
        "正面は0度。開始と終了が同じなら一点。たとえば−30から30まで5度刻みなら13方向。"
        "測定配列の各点には角度と距離(cm)が入り、最後に正面に戻した現在の角度と距離も返る。"
    ),
    "parameters": {
        "type": "object", "additionalProperties": False,
        "required": ["発話", "開始角度", "終了角度", "刻み幅"],
        "properties": {
            "発話": {"type": "string", "description": "直接入力の原文または実際の発話の全文。"},
            "開始角度": {**ANGLE, "description": "最初に測る絶対角度。左が負、右が正。"},
            "終了角度": {**ANGLE, "description": "最後に測る絶対角度。逆順も可能。"},
            "刻み幅": {"type": "integer", "minimum": 1, "maximum": 2 * LIMIT,
                    "description": "角度差を割り切る正の度数。両端を含め19点まで。一点なら1。"},
        },
    },
}
GUIDE = (
    "角度別の距離が必要なときだけ、piecar_sonarで距離計の角度を自由に決め、ソナーのように"
    "少しずつ向きを変えて測れます。左右の広がりは例えば−30度から＋30度まで"
    "5度刻みの13方向で調べられます。狭い範囲の調査や一点だけの測距もできます。"
    "角度は移動完了した指令位置、距離はセンチ、nullは未取得です。サーボの角度を変えてもカメラは正面のままです。"
    "測距は一手です。車体を動かした後は前の測距を現在の空きと見なさないでください。"
    "測定点が多いほど時間がかかります。左30度から右30度まで30度刻みなら左・正面・右の3点です。"
    "停車中の過去の測距は次に調べる方向を決める参考です。現在の通行可否を過去の距離だけで判断しません。"
)

AFTER_SCAN = (
    "直前の測距は完了し、距離計は正面です。測距結果と今の画像、正面距離、床面を照らし合わせます。"
    "探索で次に見たい場所を選び、動作に必要な空間が確かめられたら、短い旋回や前進で視点を変えます。"
    "安全が分からなければ停止します。測り直すのは新たに確認したい方向や変化があるときだけです。"
)


def command(call_id, args):
    if not isinstance(call_id, str) or not re.fullmatch(r"[\w-]{1,160}", call_id, re.ASCII):
        raise ValueError("測距の呼出IDが不正です")
    if (not isinstance(args, dict) or args.keys() != TOOL["parameters"]["properties"].keys()
            or not isinstance(args["発話"], str) or not 0 < len(args["発話"]) <= 200
            or not args["発話"].replace("\n", "").isprintable()):
        raise ValueError("測距の引数が不正です")
    a, b, step = args["開始角度"], args["終了角度"], args["刻み幅"]
    if (any(type(n) is not int for n in (a, b, step)) or max(abs(a), abs(b)) > LIMIT
            or not 1 <= step <= 2 * LIMIT or abs(b-a) % step or abs(b-a) // step > 18):
        raise ValueError("測距の角度か刻み幅が不正です")
    return {"操作": "測距", "呼出ID": call_id, **args}


def _reading(point, angle):
    if type(point.get("角度")) is not int or point["角度"] != angle:
        return False
    cm = point["距離"]
    return cm is None or type(cm) in (int, float) and 0 <= cm <= 515


def replay(data, previous, text):
    """直前に完了した一回の測距だけを、依頼と対応するツール結果として渡す。"""
    if not isinstance(previous, dict) or previous.keys() != {"呼出ID", "引数", "結果"}:
        raise ValueError("測距結果の項目が不正です")
    call_id, args, result = previous["呼出ID"], previous["引数"], previous["結果"]
    command(call_id, args)
    if (args["発話"] != text or not isinstance(result, dict) or result.keys() != {"角度", "距離", "測定"}
            or not _reading(result, 0) or not isinstance(result["測定"], list)):
        raise ValueError("測距結果が不正です")
    a, b, step = args["開始角度"], args["終了角度"], args["刻み幅"]
    delta = step if b >= a else -step
    angles = range(a, b + delta, delta)
    if (len(result["測定"]) != len(angles)
            or any(not isinstance(p, dict) or p.keys() != {"角度", "距離"} or not _reading(p, angle)
                   for p, angle in zip(result["測定"], angles))):
        raise ValueError("測距した角度と距離が一致しません")
    data["input"][:0] = [
        {"type": "function_call", "name": TOOL["name"], "call_id": call_id,
         "arguments": json.dumps(args, ensure_ascii=False)},
        {"type": "function_call_output", "call_id": call_id, "output": json.dumps(result, ensure_ascii=False)},
    ]
