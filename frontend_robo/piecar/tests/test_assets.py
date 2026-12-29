"""共通アセットを JavaScript と Python の両端で生成し、同じバイト列と失敗条件を照合する。"""
import base64
from hashlib import sha256
import json
from pathlib import Path
import shutil
import subprocess
import sys
import unittest

BASE = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(BASE), str(BASE / "raspi"), str(BASE.parent / "protocol")]
from robo_assets import MAX_BYTES, pack_assets, read_assets
from piecar_stream import NOTICES, check_wav, greeting_wav, voice_wav


class Assets(unittest.TestCase):
    def setUp(self):
        self.good = (BASE / "raspi/assets.json").read_bytes()
        self.catalog = json.loads(self.good)

    def test_asset_is_separate_from_code_and_matches_usb_profile(self):
        wav = greeting_wav()
        check_wav(wav)
        self.assertTrue(1 < (len(wav) - 44) / 32000 < 3)
        assets = read_assets(self.good)
        self.assertEqual(set(assets), {"おはようございます", "こんにちは", *NOTICES})
        self.assertEqual(pack_assets(assets), self.good)
        for item in self.catalog["items"]:
            name = item["id"]
            self.assertEqual(item["sha256"], sha256(assets[name][1]).hexdigest())
            self.assertEqual(assets[name][0], "audio/wav")
            check_wav(voice_wav(name))
        check_wav((BASE / "assets/voice/off.wav").read_bytes())

    def test_hardware_voices_match_tinybit_firmware(self):
        import re
        from io import BytesIO
        import wave
        firmware = BASE.parent / "tinybit/aidiy_tinybit/firmware/voice.ts"
        source = firmware.read_text(encoding="utf-8")
        self.assertIn("男性 Keita / 案内 1.2 倍", source)
        self.assertIn("let voiceRate = 11000", source)
        from 基本音声 import 更新データ
        self.assertEqual(更新データ(source, self.good), self.good)
        with self.assertRaises(ValueError):
            更新データ(source.replace("voiceRate = 11000", "voiceRate = 13200"), self.good)
        self.assertEqual(NOTICES, ("起動しました", "接続しました", "切断しました"))
        for n, name in enumerate(NOTICES, 1):
            raw = bytes.fromhex(re.search(rf"let voice{n} = hex\x60([0-9a-f]+)\x60 // {name}。", source)[1])
            with wave.open(BytesIO(read_assets(self.good)[name][1])) as audio:
                self.assertEqual(audio.getparams()[:3], (1, 1, 11000))
                self.assertEqual(audio.readframes(audio.getnframes()), raw)
            usb = voice_wav(name)
            self.assertAlmostEqual((len(usb) - 44) / 32000, len(raw) / 11000, places=3)

    def invalid(self):
        obj = self.catalog
        item = obj["items"][0]
        for change in [{"id":"../a"}, {"id":"か\u3099"}, {"mediaType":"application/javascript"},
                       {"size":True}, {"size":0}, {"size":item["size"]+1},
                       {"sha256":"0"*64}, {"data":item["data"][:-2]}, {"extra":"x"}]:
            yield dict(obj, items=[dict(item, **change)])
        one = json.loads(pack_assets({"小": ("image/png", b"123")}))
        yield dict(one, items=one["items"]*2)
        yield dict(one, items=[])
        yield dict(one, format="v0")
        yield dict(one, items=[dict(one["items"][0], data="MTIz=")])

    def test_untrusted_fields_are_rejected(self):
        for entry in self.invalid():
            with self.assertRaises(ValueError):
                read_assets(json.dumps(entry, ensure_ascii=False, separators=(",", ":")).encode())
        with self.assertRaises(ValueError):
            pack_assets({"大": ("image/png", b"a" * MAX_BYTES)})
        with self.assertRaises(ValueError):
            read_assets(self.good + b"\n")

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    def test_cross_language_canonical_format_and_rejection(self):
        more = {"空": ("image/png", b"123"), "x-2": ("image/jpeg", b"abcd"), **read_assets(self.good)}
        data = pack_assets(more)
        js = """
const {packAssets,readAssets}=require(process.argv[1]);
const assert=require("node:assert/strict");
const rows=JSON.parse(require("node:fs").readFileSync(0,"utf8"));
const valid=readAssets(Buffer.from(rows[0],"base64"));
for(const row of rows.slice(1)) assert.throws(()=>readAssets(Buffer.from(JSON.stringify(row))));
process.stdout.write(packAssets(new Map([...valid.entries()].reverse())));
"""
        result = subprocess.run(["node", "-e", js, str(BASE.parent / "protocol/robo_assets.cjs")],
                                input=json.dumps([base64.b64encode(data).decode("ascii"), *self.invalid()]).encode(),
                                capture_output=True, timeout=20)
        self.assertEqual(result.returncode, 0, result.stderr[:300])
        self.assertEqual(read_assets(result.stdout), more)
