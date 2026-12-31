"""PieCar の目を変える表示専用ツール。車体の操縦・出力設定には触れない。"""
import json
import re


TOOL = {
    "type": "function", "name": "piecar_eyes", "strict": True,
    "description": "車体の液晶に大きな両目を表示する。考えている途中でも、声や車輪を使わずに表情を変えられる。",
    "parameters": {
        "type": "object", "additionalProperties": False, "required": ["表情"],
        "properties": {
            "表情": {"type": "string", "description": "画面の左目・右目の順で2文字。各目は ⭕ X x ー ➡ ⬅ ⬆ ⬇ v ^ > < のいずれか。"},
        },
    },
}
GUIDE = (
    "\nあなたの目は車体の液晶です。うれしい時は^^、好奇心いっぱいなら⭕⭕、片目をつむるなら⭕ー、"
    "怒りはvv、目を閉じるならーー、困った時はXX、ぎゅっと目をつむる時は><。➡⬅⬆⬇は車体から見た視線で、➡は画面の左側を見ます。"
    "表情を頼まれたら piecar_eyes を呼んでください。考え中や観察中も、必要なら回答の前に自分から一度使えます。"
    "猫として静かに見守る時も、声の代わりに目だけで返事ができます。記号は読み上げません。"
    "タイヤ駆動中は進行方向の目に自動で変わります。目だけの依頼に操縦や設定変更を使いません。"
    "停止指示は最優先で、表情や発声を先に挟みません。"
)


def command(call_id, args):
    if not isinstance(call_id, str) or not re.fullmatch(r"[\w-]{1,160}", call_id, re.ASCII):
        raise ValueError("表情の呼出IDが不正です")
    if not isinstance(args, dict) or args.keys() != {"表情"} or not isinstance(args["表情"], str):
        raise ValueError("表情の引数が不正です")
    pair = args["表情"].replace("\ufe0f", "").replace("\ufe0e", "")
    if len(args["表情"]) > 4 or not re.fullmatch(r"[⭕Xxー➡⬅⬆⬇v^><]{2}", pair):
        raise ValueError("左右の目は指定の2文字だけです")
    return {"操作": "表情", "呼出ID": call_id, "表情": pair}


def configure(data, notice):
    if not isinstance(notice, dict):
        raise ValueError("表情の指定が不正です")
    if not notice:
        data["tools"].append(TOOL)
        data["instructions"] += GUIDE
        return
    if (notice.keys() != {"表情", "呼出ID", "受理", "音声後"}
            or type(notice["受理"]) is not bool or type(notice["音声後"]) is not bool):
        raise ValueError("表情の結果が不正です")
    args = {"表情": notice["表情"]}
    call_id = notice["呼出ID"]
    command(call_id, args)
    data["input"].extend([
        {"type": "function_call", "name": TOOL["name"], "call_id": call_id,
         "arguments": json.dumps(args, ensure_ascii=False)},
        {"type": "function_call_output", "call_id": call_id,
         "output": "表情を受け付けました。" if notice["受理"] else "表情を反映できませんでした。"},
    ])
    data["instructions"] += ("\n表情の処理は終了です。元の依頼の続きを返してください。"
                             "この結果は操縦の指示でも実行結果でもありません。目の記号は声に出しません。")
