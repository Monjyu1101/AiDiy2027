# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""Gemini Decisions APIの応答をAiDiyの共通判断形式に変換する。"""
import httpx

from AIコア.AI判断共通 import DecisionError, DecisionRequest, configured_api_key
from AIコア.AIモデル指定 import モデル指定分離

ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/decisions"


def _input(value):
    if isinstance(value, str):
        return value
    blocks = []

    def add_text(text):
        if blocks and blocks[-1]["type"] == "text":
            blocks[-1]["text"] += "\n" + text
        else:
            blocks.append({"type": "text", "text": text})

    for message in value:
        if isinstance(message.content, str):
            add_text(message.content)
        else:
            for part in message.content:
                if part.type == "input_text":
                    add_text(part.text)
                else:
                    media, data = part.image_url.split(";base64,", 1)
                    blocks.append({"type": "image", "mime_type": media.removeprefix("data:"), "data": data})
    return blocks


def _criterion(label, description):
    return f"{label}: {description}" if description else label


def _questions(questions):
    rows = {}
    for index, question in enumerate(questions, 1):
        row = {"type": "noul" if question.type == "predicate" else question.type,
               "instructions": question.instructions}
        if question.type == "choice":
            row["criteria"] = {f"c{i:04}": _criterion(option.value, option.description)
                               for i, option in enumerate(question.choices)}
        if question.type == "score":
            if len(question.levels) > 255:
                raise DecisionError("Google Decisions APIの評価段階は255件までです")
            row["criteria"] = [_criterion(level.label, level.description) for level in question.levels]
        rows[f"q{index}"] = row
    return rows


def _result(body, sent, questions):
    answers = body.get("answers")
    if not isinstance(answers, dict) or set(answers) != set(sent):
        raise ValueError("Google Decisions question keys do not match")
    result = []
    for key, question in zip(sent, questions, strict=True):
        answer = answers[key]
        if not isinstance(answer, dict) or answer.get("type") != sent[key]["type"]:
            raise ValueError("Invalid Google Decisions answer")
        row = {"type": question.type, "name": question.name}
        if question.type == "predicate":
            row["probability"] = answer.get("noul")
        else:
            row["confidence"] = answer.get("confidence")
            probs = answer.get("probabilities")
            if not isinstance(probs, dict):
                raise ValueError("Invalid Google Decisions probabilities")
            if question.type == "choice":
                options = dict(zip(sent[key]["criteria"], question.choices, strict=True))
                choice = answer.get("choice")
                if not isinstance(choice, str) or choice not in options or set(probs) != set(options):
                    raise ValueError("Google Decisions choice keys do not match")
                row["choice"] = options[choice].value
                row["probabilities"] = [{"value": opt.value, "probability": probs[id_]} for id_, opt in options.items()]
            else:
                if set(probs) != {str(i) for i in range(len(question.levels))}:
                    raise ValueError("Google Decisions score keys do not match")
                row["score"] = answer.get("score")
                row["probabilities"] = [{"value": i, "label": level.label, "probability": probs[str(i)]}
                                        for i, level in enumerate(question.levels)]
        result.append(row)
    return {"answers": result, "usage": body.get("usage")}


class DecisionAI:
    method = "google_decisions_api"
    key_field = "google_key_id"

    async def 実行(self, request: DecisionRequest, model: str, config: dict, client: httpx.AsyncClient) -> dict:
        model, effort = モデル指定分離(model)
        if effort is not None:
            raise DecisionError("Google Decisions APIはエフォート指定に未対応です")
        key = configured_api_key(config.get(self.key_field))
        if not key:
            raise DecisionError(f"{self.key_field} が未設定です")
        questions = _questions(request.questions)
        response = await client.post(ENDPOINT, headers={"x-goog-api-key": key},
                                     json={"model": model.removeprefix("models/"), "input": _input(request.input),
                                           "questions": questions})
        if not response.is_success:
            raise DecisionError(f"Google Decisions API HTTP {response.status_code}（キー・モデル・利用上限を確認）")
        return _result(response.json(), questions, request.questions)
