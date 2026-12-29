"""実際の認証、マイク、ネットワークを使わずに AI自律の OAuth 入出力を確認する。"""
import base64
import importlib.util
import io
import json
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
import wave


spec = importlib.util.spec_from_file_location("voice_pilot", Path(__file__).resolve().parents[1] / "aidiy_piecar/remote/voice_pilot.py")
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)


def stream(items, status="completed", completed=None):
    for item in items:
        yield "data: " + json.dumps({"type": "response.output_item.done", "item": item})
    if status:
        yield "data: " + json.dumps({"type": "response.completed", "response": {
            "status": status, "output": items if completed is None else completed,
        }})


def call(**args):
    return dict(type="function_call", status="completed", name="piecar_control", arguments=json.dumps(args))


class VoicePilot(unittest.TestCase):
    def test_speed_is_set_at_synthesis_and_audio_bytes_are_unchanged(self):
        async def chunks():
            yield {"type": "audio", "data": b"MP"}
            yield {"type": "WordBoundary"}
            yield {"type": "audio", "data": b"3"}

        synth = Mock(return_value=SimpleNamespace(stream=chunks))
        with patch.dict(sys.modules, {"edge_tts": SimpleNamespace(Communicate=synth)}):
            result = pilot.handle(json.dumps({"mode": "speak", "payload": "停止しました。"}))
        synth.assert_called_once_with("停止しました。", "ja-JP-NanamiNeural", rate="+20%")
        self.assertEqual(result, b"MP3")

    def test_equal_codex_tool_and_observation_for_audio_and_text(self):
        output = io.BytesIO()
        with wave.open(output, "wb") as f:
            f.setparams((1, 2, 16000, 0, "NONE", ""))
            f.writeframes(b"\x20\x08"*640)
        sensors = dict(距離cm=17.5, 測定後ms=20, 角度=0, 角度変更中=False, 近接=False, ライン=[0]*5,
                       方向="停止", 左輪出力率=0, 右輪出力率=0)
        note = "3つの速度の設定値調べて報告して"
        history = [{"番号": 1, "発話": "マイクの送信継続時間は？", "応答": "調査を開始しました。"},
                   {"番号": 1, "状態": "完了", "報告": "マイクの送信継続時間は2000ミリ秒です。"}]
        shared = {"画像": base64.b64encode(b"\xff\xd8jpg\xff\xd9").decode("ascii"), "センサー": sensors,
                  "会話履歴": history,
                  "直近の結果": {"対象": "マイク", "種類": "調査", "設定項目": "送信継続時間", "設定値": 2000}}
        with patch.object(pilot, "oauth", side_effect=lambda body, _: body):
            audio = pilot.listen({**shared, "音声": base64.b64encode(output.getvalue()).decode("ascii")})
            typed = pilot.listen({**shared, "テキスト": note}, typed=True)
            self.assertEqual(audio["tools"], typed["tools"])
            self.assertEqual([t["name"] for t in audio["tools"]], ["piecar_control", "aidiy_codex"])
            a, b = (v["input"][0]["content"] for v in (audio, typed))
            self.assertEqual(a[:-1], b[:-1])
            self.assertEqual(json.loads(a[0]["text"].split("\n", 1)[1]), history)
            self.assertIn("送信継続時間", a[1]["text"])
            self.assertIn("2000", a[1]["text"])
            self.assertEqual(a[-1]["type"], "input_audio")
            self.assertTrue(b[-1]["text"].endswith(note))
            detached = pilot.listen({"テキスト": note}, typed=True)
            self.assertEqual([p["type"] for p in detached["input"][0]["content"]], ["input_text"])
            with self.assertRaises(ValueError):
                pilot.listen({"テキスト": note, "音声": "abc"}, typed=True)

    def test_conversation_is_context_only_and_fits_with_full_audio_and_jpeg(self):
        row = {"番号": 1, "発話": "右向いて", "応答": "停止中です。"}
        for history in ([dict(row, 画像="jpeg")], [dict(row, 発話="a" * 201)], [dict(row, 番号=True)],
                        [dict(row, 発話="音"*200)]*120, {"操作": "前進"}):
            with self.assertRaises(ValueError):
                pilot.history_text(history)
        self.assertLess(4*((pilot.MAX_WAV+2)//3 + (pilot.MAX_IMAGE+2)//3) + pilot.MAX_HISTORY + 8192, pilot.MAX_INPUT)
        message = dict(type="message", status="completed", content=[{"text": '{"発話":"右向いてと言っただけ"}'}])
        self.assertEqual(pilot.decision(stream([message])), {"操作": "対象外", "発話": "右向いてと言っただけ"})
        message["content"][0]["text"] = '{"発話":"右向いて","操作":"右回転"}'
        self.assertEqual(pilot.decision(stream([message])), {"操作": "対象外"})

    def test_completion_uses_the_original_id_without_granting_more_tools(self):
        args = {"種類": "調査", "対象": "速度設定", "発話": "速度の設定を調べて"}
        item = {**call(**args), "name": "aidiy_codex", "call_id": "call_123"}
        result = pilot.decision(stream([item]))
        self.assertEqual(result, {"操作": "Codex", "呼出ID": "call_123", **args})
        for entry in ({**item, "call_id": ""}, {**item, "arguments": json.dumps({**args, "対象": "../test"})},
                      {**item, "arguments": json.dumps({**args, "shell": "extra"})}):
            with self.assertRaises(ValueError):
                pilot.decision(stream([entry]))
        with self.assertRaises(ValueError):
            pilot.decision(stream([item, call(操作="右回転", 発話="右向いて")]))
        reply = {"type": "message", "content": [{"text": "受領"}]}
        with patch.object(pilot, "oauth", return_value=reply) as post:
            self.assertEqual(pilot.notify({**result, "受付": "処理開始", "状態": "完了", "報告": "高速90%です。",
                                           "画像": "not-in-notice", "ソース": "not-in-notice"}), b"OK")
            body = post.call_args.args[0]
            self.assertEqual(body["tools"], [])
            self.assertEqual(body["input"][1]["call_id"], "call_123")
            self.assertEqual(body["input"][2]["call_id"], "call_123")
            self.assertIn("90%", body["input"][-1]["content"])
            self.assertNotIn("not-in-notice", json.dumps(body))
            self.assertFalse(body["store"])
            history = [{"番号": 1, "発話": "三つの値を教えて", "応答": "調査中です。"}]
            pilot.notify({**result, "受付": "受付", "状態": "完了", "報告": "完了", "会話履歴": history})
            notice = post.call_args.args[0]
            self.assertEqual(notice["tools"], [])
            self.assertEqual(notice["input"][0]["content"], pilot.history_text(history))

    def test_wav_jpeg_sensors_and_one_restricted_function(self):
        output = io.BytesIO()
        with wave.open(output, "wb") as f:
            f.setparams((1, 2, 16000, 0, "NONE", ""))
            f.writeframes(b"\x20\x08" * 640)
        wav = output.getvalue()
        jpeg = b"\xff\xd8jpeg\xff\xd9"
        sensors = dict(距離cm=17.5, 測定後ms=20, 角度=0, 角度変更中=False, 近接=False, ライン=[0]*5,
                       方向="停止", 左輪出力率=0, 右輪出力率=0)
        body = pilot.request_data(wav, jpeg, sensors)
        self.assertFalse(body["store"])
        self.assertFalse(body["parallel_tool_calls"])
        self.assertEqual([t["name"] for t in body["tools"]], ["piecar_control"])
        content = body["input"][0]["content"]
        self.assertEqual(content[0]["type"], "input_text")
        self.assertEqual(json.loads(content[0]["text"].splitlines()[-1]), sensors)
        self.assertEqual(content[1:], [
            {"type": "input_image", "image_url": "data:image/jpeg;base64," + base64.b64encode(jpeg).decode("ascii"), "detail": "low"},
            {"type": "input_audio", "audio_url": "data:audio/wav;base64," + base64.b64encode(wav).decode("ascii")},
        ])
        for bad in (wav[:-1], b"\0" * 8 + wav, wav + b"\0" * pilot.MAX_WAV, wav[:22]+b"\x02"+wav[23:]):
            with self.assertRaises(ValueError):
                pilot.request_data(bad, jpeg, sensors)
        with self.assertRaises(ValueError):
            pilot.request_data(wav, jpeg, dict(sensors, その他="余分な項目"))
        for bad in (jpeg[:-1], b"xyz", jpeg[:2] + b"0"*pilot.MAX_IMAGE + jpeg[-2:]):
            with self.assertRaises(ValueError):
                pilot.request_data(wav, bad, sensors)

    def test_completed_tool_only_not_a_message_or_partial_stream(self):
        right = call(操作="右回転", 発話="右向いて")
        thought = dict(type="reasoning")
        self.assertEqual(pilot.decision(stream([thought, right])), {"操作": "右回転", "発話": "右向いて"})
        self.assertEqual(pilot.decision(stream([right], completed=[]))["操作"], "右回転")
        for text, expected in (("右回転", "対象外"), ("無音", "無音")):
            reply = dict(type="message", status="completed", content=[dict(type="output_text", text=text)])
            self.assertEqual(pilot.decision(stream([reply])), {"操作": expected})
        for events in (
            stream([right, right]), stream([right], status="incomplete"), stream([right], status=None),
            stream([right], completed=[call(操作="左回転", 発話="左向いて")]),
            stream([{**right, "name": "executeCommand"}]), stream([{**right, "status": "in_progress"}]),
            stream([call(操作="右回転", 発話="右向いて", 走行秒数=1)]), stream([call(操作="後退", 発話="下がって")]),
            stream([call(操作="停止")]), stream([{**right, "arguments": '{"操作":"右回転","発話":"a","発話":"b"}'}]),
            ['data: {"type":"error"}'], ["data: " + "a" * 262144],
        ):
            with self.assertRaises(ValueError):
                pilot.decision(events)
