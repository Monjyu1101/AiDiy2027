"""Offline Gemini 3.8 REST/WAV regressions. No credentials or network calls."""
import ast
import base64
import io
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch, Mock

ROOT = Path(__file__).resolve().parents[1]

class GeminiTTS38(unittest.TestCase):
    def setUp(self):
        import hermes_main  # noqa: F401
        from speech.synthesis import providers as provider
        from tools import tts_tool
        from hermes_cli import aidiy_credentials

        self.enterContext(patch.object(aidiy_credentials, "read_config", return_value={"google_key_id": "mock-only"}))
        self.enterContext(patch.object(provider, "_read_gemini_persona_prompt", lambda config: config.get("persona", "")))
        self.enterContext(patch.object(provider, "_compose_gemini_tts_prompt", lambda text, *a, **kw: "legacy:" + text))
        self.enterContext(patch.object(tts_tool, "_resolve_max_text_length", return_value=32000))
        self.wrap = self.enterContext(patch.object(provider, "_wrap_pcm_as_wav", return_value=b"legacy-wav"))
        self.tags = self.enterContext(patch.object(provider, "_gemini_audio_tags_enabled", return_value=False))
        self.post = self.enterContext(patch("requests.post", return_value=Mock(status_code=200)))
        self.provider = provider
        self.wav = io.BytesIO()
        with wave.open(self.wav,'wb') as w:
            w.setnchannels(1);w.setsampwidth(2);w.setframerate(24000);w.writeframes(b'\0\1'*16)
        self.audio = self.wav.getvalue()
        self.enterContext(patch.object(provider, "_read_tts_response_json", side_effect=lambda *a, **kw: {
            "candidates": [{"content": {"parts": [{"inlineData": {
                "data": base64.b64encode(self.audio).decode(), "mimeType": "audio/wav"}}]}}]}))

    def run_tts(self, config=None):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "result.wav"
            self.provider._generate_gemini_tts("  本文だけ\n", str(output), {"gemini": config or {}})
            return output.read_bytes()

    def test_shipped_defaults_are_38(self):
        source = ast.parse((ROOT/'speech/synthesis/providers.py').read_text(encoding='utf-8'))
        default = next(n.value.value for n in source.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='DEFAULT_GEMINI_TTS_MODEL' for t in n.targets))
        self.assertEqual(default,'gemini-3.8-flash-tts')
        config = (ROOT/'hermes_cli/config_defaults.py').read_text(encoding='utf-8')
        self.assertIn('"model": "gemini-3.8-flash-tts"',config)
        self.assertNotIn('gemini-2.5-flash-preview-tts',config)

    def test_default_transcript_style_and_wav_pass_through(self):
        self.assertEqual(self.run_tts({'persona':'Calm voice'}),self.audio)
        args,kw=self.post.call_args
        self.assertIn('/gemini-3.8-flash-tts:generateContent',args[0])
        self.assertEqual(kw['json']['contents'][0]['parts'],[{'text':'  本文だけ\n','speechMetadata':{'style':'Calm voice'}}])
        self.assertEqual(kw['json']['generationConfig']['responseModalities'],['AUDIO'])
        self.wrap.assert_not_called()
        self.tags.assert_not_called()

    def test_explicit_flash_lite_uses_the_same_38_protocol(self):
        self.assertEqual(self.run_tts({'model':'gemini-3.8-flash-lite-tts','persona':'Calm'}),self.audio)
        args, kw = self.post.call_args
        self.assertIn('/gemini-3.8-flash-lite-tts:',args[0])
        self.assertEqual(kw['json']['contents'][0]['parts'],[{'text':'  本文だけ\n','speechMetadata':{'style':'Calm'}}])

    def test_persisted_old_default_resolved_without_config_write(self):
        config={'model':'gemini-2.5-flash-preview-tts'}
        self.run_tts(config)
        self.assertIn('/gemini-3.8-flash-tts:',self.post.call_args.args[0])
        self.assertEqual(config,{'model':'gemini-2.5-flash-preview-tts'})

    def test_explicit_other_model_preserved_with_pcm(self):
        self.audio=b'\0\1'*16
        self.assertEqual(self.run_tts({'model':'gemini-2.5-pro-preview-tts'}),b'legacy-wav')
        self.assertIn('/gemini-2.5-pro-preview-tts:',self.post.call_args.args[0])
        self.wrap.assert_called_once_with(self.audio)

    def test_38_nonwav_rejected_without_retry(self):
        self.audio=b'\0\1'*16
        with self.assertRaisesRegex(RuntimeError,'not a WAV'):self.run_tts()
        self.post.assert_called_once()

    def test_truncated_wav_rejected(self):
        self.audio=self.audio[:-2]
        with self.assertRaisesRegex(RuntimeError,'truncated'):self.run_tts()

    def test_http_failure_no_model_fallback(self):
        self.post.return_value.status_code = 404
        self.enterContext(patch.object(self.provider, "_read_tts_response_bytes",
                                       return_value=b'{"error":{"message":"model unavailable"}}'))
        with self.assertRaisesRegex(RuntimeError,'model unavailable'):self.run_tts()
        self.post.assert_called_once()

if __name__=='__main__':unittest.main()
