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
    def test_session_headers_are_scoped_to_the_request_and_never_enter_the_prompt(self):
        first = "d972f53f-f014-40df-a5df-e49226cd360a"
        second = "34d8b327-c1af-43c6-bbdd-71ddbc2b3fdb"
        with patch.object(pilot, "oauth_headers", side_effect=lambda _: {}), patch("httpx.stream") as post:
            for sid, options, effort in [(first, {"反復継続": True}, "disabled"), (second, {}, "high")]:
                reply = post.return_value.__enter__.return_value
                reply.iter_lines.return_value = stream([call(操作="状態確認", 発話="今の距離")])
                self.assertEqual(pilot.listen(dict(テキスト="今の距離", セッションID=sid, **options),
                                              typed=True)["操作"], "状態確認")
                fields = post.call_args.kwargs
                self.assertEqual(fields["headers"], {"session-id": sid, "thread-id": sid})
                self.assertEqual(fields["json"]["reasoning"]["effort"], effort)
                self.assertNotIn(sid, json.dumps(fields["json"]))
                self.assertFalse(fields["json"]["store"])
            for bad in ("他の値", second + "\r\n", 123, []):
                with self.assertRaises(ValueError):
                    pilot.listen(dict(テキスト="今の距離", セッションID=bad), typed=True)
            self.assertEqual(post.call_count, 2)

    def test_prompt_is_shared_by_dialogue_incoming_wav_and_autonomous_steps(self):
        output = io.BytesIO()
        with wave.open(output, "wb") as f:
            f.setparams((1, 2, 16000, 0, "NONE", ""))
            f.writeframes(b"\x20\x08" * 640)
        wav = base64.b64encode(output.getvalue()).decode("ascii")
        sensors = dict(距離cm=64, 測定後ms=10, 角度=0, 角度変更中=False, 近接=False, ライン=[0]*5,
                       方向="停止", 左輪出力率=0, 右輪出力率=0)
        history = [{"番号": 1, "発話": pilot.CAT, "応答": "光が見えるよ。"}]
        common = dict(画像=base64.b64encode(b"\xff\xd8jpeg\xff\xd9").decode("ascii"), センサー=sensors,
                      会話履歴=history, 音声合成={})
        current = dict(指令=pilot.CAT, 前回の結果="光が見えるよ。", 役割=pilot.CAT)
        incoming = dict(**common, 音声=wav, 途中依頼=current)
        with patch.object(pilot, "oauth", side_effect=lambda data, _, session_id: data):
            direct = pilot.listen({"テキスト": "こんにちは"}, typed=True)
            voice = pilot.listen(incoming)
            tour = pilot.listen(dict(**common, テキスト="部屋を探索して", 反復継続=True, 反復=dict(探索=True, 前回の結果="")), typed=True)
            cat = pilot.listen(dict(**common, テキスト=pilot.CAT, 反復継続=True, 反復=dict(探索=False, 役割=pilot.CAT, 前回の結果="")), typed=True)
            first = pilot.listen({"テキスト": "距離を教えて", "反復継続": True}, typed=True)
            later = pilot.listen(dict(テキスト="距離を教えて", 反復継続=True,
                                      反復=dict(探索=False, 前回の結果="約64センチです。")), typed=True)
            for req in (direct, voice):
                self.assertEqual(req["reasoning"], {"effort": "high"})
            for req in (first, later, tour, cat):
                self.assertEqual(req["reasoning"], {"effort": "disabled"})
            for extra in ({"反復継続": 1}, {"推論レベル": "low"}, {"反復継続": "persistent"}):
                with self.assertRaises(ValueError):
                    pilot.listen({"テキスト": "こんにちは", **extra}, typed=True)
            with self.assertRaises(ValueError):
                pilot.listen({**incoming, "反復継続": True})
            for req in (direct, voice, tour, cat):
                self.assertTrue(req["instructions"].startswith("あなたはAIですがユーザーの指示を実行すると共に好奇心旺盛に物理世界を楽しんで下さい。"))
                self.assertIn("会話もできます", req["instructions"])
                self.assertFalse(req["store"])
                self.assertFalse(req["parallel_tool_calls"])
            self.assertIn("今回の音声だけ", voice["instructions"])
            self.assertIn("最後の回答も自動で音声合成", voice["instructions"])
            self.assertEqual([t["name"] for t in voice["tools"]], ["piecar_control", "aidiy_codex", "piecar_tts"])
            self.assertEqual([t["name"] for t in cat["tools"]], ["piecar_tts"])
            self.assertEqual([t["name"] for t in tour["tools"]], ["piecar_control", "piecar_tts"])
            parts = voice["input"][0]["content"]
            self.assertEqual(json.loads(parts[0]["text"].splitlines()[-1]), history)
            self.assertIn("処理中に届いた依頼", parts[1]["text"])
            self.assertEqual(json.loads(parts[1]["text"].splitlines()[-1]), current)
            self.assertEqual(json.loads(parts[-3]["text"].splitlines()[-1]), sensors)
            self.assertEqual(parts[-2]["type"], "input_image")
            self.assertEqual(parts[-1], {"type": "input_audio", "audio_url": "data:audio/wav;base64," + wav})
            for ctx in [dict(指令="", 前回の結果="前進"), {**current, "役割": "操作"}, {**current, "命令": "右回転"}]:
                with self.assertRaises(ValueError):
                    pilot.listen({**incoming, "途中依頼": ctx})
            with self.assertRaises(ValueError):
                pilot.listen(dict(**common, テキスト="右向いて", 途中依頼=current), typed=True)

    def test_eyes_only_accept_complete_display_calls_and_replay_together_with_tts_in_order(self):
        item = {**call(表情="^^"), "name": "piecar_eyes", "call_id": "call_eyes"}
        for pair in ("^^", "vv", "><", "⭕ー", "xx", "XX", "➡️⬅️", "⬆⬇"):
            value = pilot.decision(stream([{**item, "arguments": json.dumps({"表情": pair})}]), eyes=True)
            self.assertEqual(value, dict(操作="表情", 表情=pair.replace("\ufe0f", ""), 呼出ID="call_eyes"))
        for args in ({"表情": "^^", "操作": "前進"}, {"表情": "右折"}, {"表情": "通常"}, {"表情": "^^^"},
                     {"タイヤ": True}, {"表情": "<script>"}, {"表情": None}):
            with self.assertRaises(ValueError):
                pilot.decision(stream([{**item, "arguments": json.dumps(args)}]), eyes=True)
        with self.assertRaises(ValueError):
            pilot.decision(stream([item]))
        with self.assertRaises(ValueError):
            pilot.decision(stream([item], status=None), eyes=True)
        with self.assertRaises(ValueError):
            pilot.decision(stream([item, call(操作="前進", 発話="前進")]), eyes=True)
        with patch.object(pilot, "oauth", side_effect=lambda data, _, session_id: data):
            data = pilot.listen(dict(テキスト="笑って", 表情={}, 音声合成={}), typed=True)
            tools = {t["name"]: t for t in data["tools"]}
            self.assertIn("piecar_eyes", tools)
            self.assertEqual(tools["piecar_eyes"]["parameters"]["required"], ["表情"])
            self.assertNotIn("タイヤを設定", str(tools))
            for after in (False, True):
                speech = dict(呼出ID="call_tts", 発話="笑って", 本文="こんにちは。", 受理=True)
                eyes = dict(呼出ID="call_eyes", 表情="^^", 受理=True, 音声後=after)
                data = pilot.listen(dict(テキスト="笑って", 表情=eyes, 音声合成=speech), typed=True)
                self.assertTrue(all(t["name"] not in ("piecar_eyes", "piecar_tts") for t in data["tools"]))
                first, out1, second, out2 = data["input"][-4:]
                self.assertEqual([first["name"],second["name"]], ["piecar_tts","piecar_eyes"] if after
                                 else ["piecar_eyes","piecar_tts"])
                self.assertEqual(first["call_id"], out1["call_id"])
                self.assertEqual(second["call_id"], out2["call_id"])
                with self.assertRaises(ValueError):
                    pilot.listen(dict(テキスト="笑って", 表情=eyes, 音声合成={**speech, "呼出ID": "call_eyes"}), typed=True)

    def test_interim_speech_is_a_single_tool_with_a_receipt_and_a_separate_final_answer(self):
        phrase = "何が見える？"
        args = dict(発話=phrase, 本文="見てみるね。")
        notice = dict(**args, 呼出ID="call_voice", 受理=True)
        request = dict(テキスト=phrase, 音声合成=notice)
        item = {**call(**args), "name": "piecar_tts", "call_id": "call_voice"}
        self.assertEqual(pilot.decision(stream([item]), tts=True), dict(操作="音声合成", 呼出ID="call_voice", **args))
        with patch.object(pilot, "oauth", side_effect=lambda data, _, session_id: data):
            data = pilot.listen(request, typed=True)
            self.assertNotIn("piecar_tts", [t["name"] for t in data["tools"]])
            question, tool, result = data["input"]
            self.assertTrue(question["content"][0]["text"].endswith(phrase))
            self.assertEqual(tool["name"], "piecar_tts")
            self.assertEqual(json.loads(tool["arguments"]), args)
            self.assertEqual(result["type"], "function_call_output")
            self.assertEqual(tool["call_id"], result["call_id"])
            self.assertIn("最後の回答も自動で音声合成", data["instructions"])
        with self.assertRaises(ValueError):
            pilot.decision(stream([item]))
        for bad in [{**args, "本文": "a"*41}, {**args, "操作": "前進"}, {**args, "本文": "https://example.org"}]:
            with self.assertRaises(ValueError):
                pilot.decision(stream([{**item, "arguments": json.dumps(bad)}]), tts=True)
        answer = json.dumps({"発話": phrase, "応答": "黄色い車だよ。"})
        message = dict(type="message", status="completed", content=[{"text": answer}])
        with patch.object(pilot, "oauth", side_effect=lambda _, parse, session_id: parse(stream([message]))):
            self.assertEqual(pilot.listen(request, typed=True), {"操作": "会話", **json.loads(answer)})
            message["content"][0]["text"] = json.dumps({"発話": phrase, "応答": "走るよ", "操作": "前進"})
            self.assertEqual(pilot.listen(request, typed=True), {"操作": "対象外"})

    def test_cat_observation_cannot_drive_or_modify(self):
        payload = dict(テキスト=pilot.CAT, 画像=base64.b64encode(b"\xff\xd8jpeg\xff\xd9").decode("ascii"),
                       センサー=dict(距離cm=40, 測定後ms=30, 角度=0, 角度変更中=False, 近接=False, ライン=[0]*5,
                                 方向="停止", 左輪出力率=0, 右輪出力率=0),
                       反復=dict(探索=False, 役割=pilot.CAT, 前回の結果="挨拶したよ。"), 音声合成={})
        item = dict(type="message", status="completed", content=[dict(text="見守り")])
        with patch.object(pilot, "oauth", side_effect=lambda _, parse, session_id: parse(stream([item]))):
            self.assertEqual(pilot.listen(payload, typed=True), {"操作": "見守り", "発話": pilot.CAT})
            item = call(操作="前進", 発話=pilot.CAT)
            with self.assertRaises(ValueError):
                pilot.listen(payload, typed=True)
            item = {**call(種類="変更", 対象="速度設定", 発話=pilot.CAT), "name": "aidiy_codex", "call_id": "change"}
            with self.assertRaises(ValueError):
                pilot.listen(payload, typed=True)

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
        with patch.object(pilot, "oauth", side_effect=lambda body, _, session_id: body):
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

    def test_exploration_uses_a_single_control_and_continues_with_the_original_goal(self):
        goal = "部屋の中を自由に探索して"
        shared = {"テキスト": goal, "画像": base64.b64encode(b"\xff\xd8jpg\xff\xd9").decode("ascii"),
                  "センサー": dict(距離cm=105, 測定後ms=20, 角度=0, 角度変更中=False, 近接=False, ライン=[0]*5,
                                方向="停止", 左輪出力率=0, 右輪出力率=0)}
        step = {"探索": True, "前回の結果": ""}
        with patch.object(pilot, "oauth", side_effect=lambda body, _, session_id: body):
            data = pilot.listen({**shared, "反復": step}, typed=True)
            self.assertEqual([tool["name"] for tool in data["tools"]], ["piecar_control"])
            self.assertFalse(data["parallel_tool_calls"])
            self.assertIn("今回の一手だけ", data["instructions"])
            self.assertEqual(data["input"][0]["content"][-1]["text"], "ユーザーの直接入力\n" + goal)
            step["前回の結果"] = "右回転の指示を送りました。"
            more = pilot.listen({**shared, "反復": step}, typed=True)
            parts = more["input"][0]["content"]
            self.assertIn(step["前回の結果"], parts[0]["text"])
            self.assertIn("input_image", [part["type"] for part in parts])
            self.assertEqual(parts[-1]["text"], "ユーザーの直接入力\n" + goal)
            self.assertNotIn(pilot.CONTINUE_INSTRUCTIONS, data["instructions"])
            self.assertIn(pilot.CONTINUE_INSTRUCTIONS, more["instructions"])
            self.assertEqual(data["tools"], more["tools"])
            for bad in [None, {}, {"探索": 1, "前回の結果": "a"}, {**step, "関数": "追加"},
                        {"探索": False, "前回の結果": ""}, {**step, "前回の結果": "x"*201}]:
                with self.assertRaises(ValueError):
                    pilot.listen({**shared, "反復": bad}, typed=True)
            with self.assertRaises(ValueError):
                pilot.listen({"テキスト": goal, "反復": step}, typed=True)
            with self.assertRaises(ValueError):
                pilot.listen({**shared, "音声": "", "反復": step})
            regular = pilot.listen({"テキスト": "右向いて", "反復": {**step, "探索": False}}, typed=True)
            self.assertIn("反復継続", regular["instructions"])
            self.assertEqual(regular["input"][0]["content"][-1]["text"], "ユーザーの直接入力\n右向いて")

    def test_repeat_cue_is_separate_from_the_users_original_question(self):
        goal = "前方の距離を教えて"
        result = "前方の距離は約37センチです。"
        history = [{"番号": 1, "発話": goal, "応答": result}]
        data = pilot.request_data(None, None, None, text=goal, history=history,
                                  step={"探索": False, "前回の結果": result})
        self.assertIn("続けて", data["instructions"])
        self.assertNotIn(goal, data["instructions"])
        parts = data["input"][0]["content"]
        self.assertIn(result, parts[-2]["text"])
        self.assertEqual(parts[-1], {"type": "input_text", "text": "ユーザーの直接入力\n" + goal})
        self.assertFalse(any("続けて" in part["text"] for part in parts))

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
            self.assertEqual(body["reasoning"], {"effort": "high"})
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
            stream([call(操作="右回転", 発話="右向いて", 操縦秒数=1)]), stream([call(操作="後退", 発話="下がって")]),
            stream([call(操作="停止")]), stream([{**right, "arguments": '{"操作":"右回転","発話":"a","発話":"b"}'}]),
            ['data: {"type":"error"}'], ["data: " + "a" * 262144],
        ):
            with self.assertRaises(ValueError):
                pilot.decision(events)
