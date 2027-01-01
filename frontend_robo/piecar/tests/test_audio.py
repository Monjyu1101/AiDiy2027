"""USB 音声の信号処理と通常の制御・音声 TLS を、実車や音声出力なしで検証する。"""
import asyncio
import io
import json
from math import pi, sin
from pathlib import Path
import shutil
import ssl
from struct import pack, unpack
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock, patch
import wave

from test_program import Fixture, ROOT, TOKEN
from direct_methods import available_devices
from piecar_control import Control, MockMotor, Reading
from piecar_stream import (AUDIO_FORMAT, FRAME_MS, LOUD, MAX_WAV, NO_ECHO, PCM_BYTES, MicrophoneGate,
                           EchoTiming, PlaybackGain, VehicleAudio, check_wav, greeting_wav, speaker_level, spectrum, suppress_echo,
                           usb_audio_devices)
from robo_protocol import MAX_LINE, PROTOCOL, VERSION, encode
from serve import Session, handler
from 機器.マイク import マイク

MIC, SPEAKER = "plughw:2,0", "plughw:3,1"


def pcm(value):
    return pack("<h", value) * (PCM_BYTES // 2)


def wav(data):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as output:
        output.setparams((1, 2, 16000, 0, "NONE", ""))
        output.writeframes(data)
    return buffer.getvalue()


class Signal(unittest.TestCase):
    def test_q5_is_selected_by_usb_id_for_each_available_direction(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for index, usb_id in ((1, "0001:0002"), (4, "1233:1719")):
                card = root / f"card{index}"
                (card / "pcm0p").mkdir(parents=True)
                (card / "usbid").write_text(usb_id + "\n", encoding="ascii")
            (root / "card1/pcm0c").mkdir()
            self.assertEqual(usb_audio_devices(root), {"マイク": "plughw:1,0", "スピーカー": "plughw:4,0"})
            (root / "card4/pcm0c").mkdir()
            self.assertEqual(usb_audio_devices(root), {"マイク": "plughw:4,0", "スピーカー": "plughw:4,0"})
            (root / "card4/usbid").write_text("1233:1719 serial", encoding="ascii")
            self.assertEqual(usb_audio_devices(root), {"マイク": "plughw:1,0", "スピーカー": "plughw:1,0"})

    def test_only_usb_recording_and_playback_devices_are_selected_independently(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "card0/pcm0p").mkdir(parents=True)
            (root / "card0/pcm0c").mkdir()
            self.assertEqual(usb_audio_devices(root), {})
            for i in (10, 3, 2):
                (root / f"card{i}").mkdir()
                (root / f"card{i}/usbid").touch()
            (root / "card3/pcm1p").mkdir()
            self.assertEqual(usb_audio_devices(root), {"スピーカー": SPEAKER})
            (root / "card10/pcm0p").mkdir()
            (root / "card2/pcm0c").mkdir()
            self.assertEqual(usb_audio_devices(root), {"スピーカー": SPEAKER, "マイク": MIC})
            with patch.object(Path, "glob", side_effect=PermissionError):
                self.assertEqual(usb_audio_devices(root), {})

    def test_no_audio_and_each_optional_device_and_bluetooth(self):
        state = Session(Control(MockMotor(), lambda: Reading(15.25, "00100")))
        names = {"マイク", "スピーカー"}
        for connected in ({}, {"マイク": MIC}, {"スピーカー": SPEAKER}, {"マイク": MIC, "スピーカー": SPEAKER}):
            state.audio = VehicleAudio(state, connected) if connected else None
            state.owner = "Wi-Fi"
            self.assertEqual(set(available_devices(state)) & names, set(connected))
            self.assertTrue({"車体", "車載カメラ", "操縦部"} <= set(available_devices(state)))
            state.owner = "BT"
            bt = available_devices(state)
            self.assertEqual(set(bt) & names, set(connected))
            if "スピーカー" in bt:
                self.assertIn("試験再生", bt["スピーカー"][1])
                self.assertIn("オウム返しを設定", bt["スピーカー"][1])
                self.assertNotIn("再生", bt["スピーカー"][1])

    def test_sustained_voice_and_each_new_peak_renew_two_seconds_of_silence(self):
        gate = MicrophoneGate(マイク("音声仕様を取得", {}, {}))
        self.assertIsNone(gate.feed(pcm(0)))
        self.assertIs(gate.feed(pcm(-2500)), True)
        for _ in range(120):
            self.assertIs(gate.feed(pcm(2500)), True)
        for _ in range(49):
            self.assertIs(gate.feed(pcm(0)), False)
        self.assertIs(gate.feed(pcm(-32768)), True)
        for _ in range(50):
            self.assertIs(gate.feed(pcm(0)), False)
        self.assertIsNone(gate.feed(pcm(0)))
        with self.assertRaises(ValueError):
            gate.feed(b"")

    def test_noise_floor_and_module_setting(self):
        gate = MicrophoneGate({"音量しきい値": 1000, "送信継続時間": 80})
        for _ in range(50):
            self.assertIsNone(gate.feed(pcm(500)))
        self.assertIsNone(gate.feed(pcm(1499)))
        self.assertTrue(gate.feed(pcm(1600)))
        self.assertEqual([gate.feed(pcm(0)) for _ in range(3)], [False, False, None])

    def test_noisy_room_after_quiet_usb_start_releases_and_accepts_next_voice(self):
        gate = MicrophoneGate(マイク("音声仕様を取得", {}, {}))
        self.assertIsNone(gate.feed(pcm(1800)))
        self.assertIsNone(gate.feed(pcm(3500)))
        self.assertEqual(gate.boundary, 4300)
        for _ in range(50):
            gate.feed(pcm(142))
        self.assertTrue(gate.feed(pcm(3664)))
        # 旧版は判定値が 2642 のまま、静かな 2 秒が永遠に得られない。
        noise = [1850, 2700, 2120, 3500, 2460, 4100, 1800, 2960, 5200, 2330]
        for level in noise * 20:
            gate.feed(pcm(level))
        self.assertEqual(gate.remaining, 0)
        self.assertGreater(gate.boundary, max(noise))
        self.assertTrue(gate.feed(pcm(8500)))
        for level in noise * 5:
            self.assertIs(gate.feed(pcm(level)), False)
        self.assertEqual(gate.remaining, 0)

    def test_steady_noise_above_old_threshold_cannot_latch_forever(self):
        gate = MicrophoneGate(マイク("音声仕様を取得", {}, {}))
        for _ in range((MAX_WAV - 44) // PCM_BYTES):
            self.assertTrue(gate.feed(pcm(4000)))
        for _ in range(100):
            gate.feed(pcm(4000))
        self.assertEqual(gate.remaining, 0)
        self.assertTrue(gate.feed(pcm(8000)))

    def test_playback_is_excluded_through_first_pause_and_never_trains_noise_floor(self):
        gate = MicrophoneGate(マイク("音声仕様を取得", {}, {}))
        gate.feed(pcm(2000))
        self.assertTrue(gate.feed(pcm(6200)))
        for level in [30000, 0, 3500] * 20:
            gate.feed(pcm(level), playback=True)
        self.assertEqual(list(gate.levels), [2000])
        self.assertTrue(gate.feed(pcm(5200)))
        self.assertTrue(gate.excluded)
        self.assertIs(gate.feed(pcm(1700)), False)
        self.assertTrue(gate.excluded)
        self.assertEqual(gate.remaining, 0)
        self.assertTrue(gate.feed(pcm(6500)))
        self.assertFalse(gate.excluded)

    def test_attenuation_precedes_detection_and_does_not_reverse_polarity(self):
        self.assertEqual(speaker_level([0, 128]), .5)
        self.assertEqual(speaker_level([255] * 128), 1)
        self.assertEqual(speaker_level([]), 0)
        level = speaker_level([8] * 128)
        sample = pack("<5h", -6000, -50, 0, 50, 6000)
        self.assertEqual(suppress_echo(sample, .01), sample)
        self.assertEqual(unpack("<5h", suppress_echo(sample, level)), (-2928, 0, 0, 0, 2928))
        gate = MicrophoneGate(マイク("音声仕様を取得", {}, {}))
        self.assertIsNone(gate.feed(suppress_echo(pcm(5000), level)))
        self.assertTrue(gate.feed(pcm(5000)))

    def test_input_interrupts_at_filtered_threshold_and_keeps_the_first_word(self):
        gate = MicrophoneGate({"音量しきい値": 2500, "送信継続時間": 80})
        level = speaker_level([8] * 128)  # 再生分として振幅 3072 を差し引く。
        gate.feed(pcm(450))
        self.assertIsNone(gate.feed(suppress_echo(pcm(6021), level), playback=True, interruptible=True))
        self.assertFalse(gate.interrupting)
        self.assertTrue(gate.feed(suppress_echo(pcm(6022), level), playback=True, interruptible=True))
        self.assertEqual(gate.peak, gate.boundary)
        self.assertTrue(gate.interrupting)
        self.assertFalse(gate.excluded)
        self.assertFalse(gate.feed(pcm(100), playback=True))
        self.assertFalse(gate.excluded)
        self.assertTrue(gate.feed(pcm(5000)))
        self.assertFalse(gate.excluded)
        self.assertEqual([gate.feed(pcm(0)) for _ in range(3)], [False, False, None])
        self.assertFalse(gate.interrupting)

    def test_aligned_gap_admits_voice_in_first_frame_without_replaying_own_audio(self):
        from random import Random
        rng = Random(27)
        blocks = [pack("<640h", *(rng.randint(-24000, 24000) for _ in range(640))) for _ in range(10)]
        blocks[5:7] = [pcm(0), pcm(0)]
        timing = EchoTiming(wav(b"".join(blocks)))
        gate = MicrophoneGate({"音量しきい値": 2500, "送信継続時間": 2000})
        for i in range(7):
            timing.append(i, blocks[i])
            mic = blocks[i - 2] if i >= 2 else pcm(0)
            filtered = timing.suppress(mic, 1., (i + 1) * FRAME_MS)
            self.assertIsNone(gate.feed(filtered, playback=True, interruptible=True))
        self.assertEqual(timing.delay, 80)
        self.assertEqual(timing.gaps, 0)
        # 再生は次の言葉へ進んでいるが、マイクには 80 ms 前の語間が届いている。
        timing.append(7, blocks[7])
        filtered = timing.suppress(pcm(2500), 1., 320)
        self.assertEqual(filtered, pcm(0)[:640] + pcm(2500)[640:])
        self.assertTrue(gate.feed(filtered, playback=True, interruptible=True))
        self.assertTrue(gate.interrupting)
        self.assertEqual(timing.gaps, 20)
        # 駆動中に連続性が失われたら推定を再利用しない。
        timing.append(30, pcm(0))
        self.assertEqual(timing.suppress(pcm(10000), 1., 1240), pcm(0))

    def test_contiguous_capture_uses_sample_time_despite_variable_usb_delivery(self):
        # 80ms 遅れで戻る同じ音。Python に届く時刻だけが 0～18ms 揺れる。
        from random import Random
        rng = Random(71)
        blocks = [pack("<640h", *(rng.randint(-22000, 22000) for _ in range(640))) for _ in range(10)]
        blocks[5:7] = [pcm(0), pcm(0)]
        timing = EchoTiming(wav(b"".join(blocks)))
        timing.append(0, blocks[0])
        for i, jitter in enumerate((0, 5, 0, 17, 2, 18, 1, 14)):
            timing.append(i+1, blocks[i+1])
            mic = blocks[i-2] if i >= 2 else pcm(0)
            if i == 7:
                mic = pcm(4500)
            filtered = timing.suppress(mic, 1., (i+1)*FRAME_MS + jitter)
            if i < 7:
                self.assertEqual(filtered, pcm(0))
        self.assertEqual(timing.delay, 80)
        self.assertEqual(filtered, pcm(0)[:640] + pcm(4500)[640:])
        # 欠落した入力を連続扱いして、古い語間を現在の音に適用しない。
        timing.append(9, blocks[9])
        self.assertEqual(timing.suppress(pcm(4500), 1., 400), pcm(0))
        self.assertFalse(timing.matches)

    def test_consistent_partial_matches_recover_a_noisy_gap_both_polarities(self):
        from random import Random
        for polarity in (1, -1):
            rng = Random(1)
            raw = [[rng.randint(-9000, 9000) for _ in range(640)] for _ in range(10)]
            blocks = [pack("<640h", *block) for block in raw]
            blocks[6:8] = [pcm(0), pcm(0)]
            timing = EchoTiming(wav(b"".join(blocks)))
            timing.append(0, blocks[0])
            for i in range(9):
                timing.append(i+1, blocks[i+1])
                mic = pcm(0)
                if 2 <= i < 8:
                    mic = pack("<640h", *(polarity * (v + rng.randint(-16000, 16000)) for v in raw[i-2]))
                filtered = timing.suppress(pcm(4800) if i == 8 else mic, 1., (i+1)*FRAME_MS)
                if i < 8:
                    self.assertEqual(filtered, pcm(0))
            self.assertEqual(timing.delay, 80)
            self.assertEqual(filtered, pcm(0)[:640] + pcm(4800)[640:])
            self.assertEqual(timing.combined_gaps, 20)
            timing.reset_input()
            self.assertIsNone(timing.combined)

    def test_partial_echo_alignment_needs_unique_lag_sign_and_recent_evidence(self):
        for scores in [[{320: 25}]*3, [{320: 22}]*4, [{320: 29}]*3 + [{320: -29}],
                       [{320: 27, 380: 27}]*4, [{320: 28}, {322: 29}]*2]:
            timing = EchoTiming(wav(pcm(0)*20))
            for i, row in enumerate(scores):
                timing.combine(row, (i+1)*FRAME_MS)
            self.assertIsNone(timing.combined)
        timing = EchoTiming(wav(pcm(0)*20))
        for t in (40, 80, 120, 480):
            timing.combine({320: 25}, t)
        self.assertIsNone(timing.combined)
        for t in (520, 560, 600):
            timing.combine({320: 25}, t)
        self.assertEqual(timing.combined, (600, 80))
        timing.append(15, pcm(0))
        timing.matches.append((640, 120))
        self.assertIsNone(timing.estimate(pcm(0), 640))
        timing.matches.clear()
        for i in range(16, 21):
            timing.append(i, pcm(0))
        self.assertIsNone(timing.estimate(pcm(0), 840))

    def test_capture_clock_rejects_half_frame_jump_and_unavailable_reference(self):
        for at in (340, 380, 401):
            timing = EchoTiming(wav(pcm(0) * 12))
            timing.append(9, pcm(0))
            timing.sample_at = 320
            timing.matches.extend([(240, 80), (280, 80), (320, 80)])
            self.assertEqual(timing.suppress(pcm(9000), 1., at), pcm(0))
            self.assertFalse(timing.matches)
            self.assertEqual(timing.gaps, 0)

    def test_ambiguous_or_stale_echo_timing_keeps_normal_suppression(self):
        timing = EchoTiming(wav(pcm(0) * 30))
        timing.append(20, pcm(0))
        for samples in ([], [(720, 60), (760, 60)], [(720, 40), (760, 80), (800, 100)],
                        [(640, 80), (680, 80), (720, 80), (760, 120)],
                        [(40, 80), (80, 80), (120, 80)]):
            timing.matches.clear()
            timing.matches.extend(samples)
            self.assertEqual(timing.suppress(pcm(8000), .5, 840), pcm(0))
        self.assertEqual(timing.gaps, 0)

    def test_quiet_gap_correction_still_rejects_loud_returning_speaker_peaks(self):
        # Q5+ の補正前後のピーク差をもとに、語間の残響が大きい場合を模擬する。
        for source, raw in [(1849, 32768), (530, 12221), (361, 10752), (889, 20276)]:
            timing = EchoTiming(wav(pcm(source) * 30))
            timing.append(20, pcm(0))
            timing.matches.extend([(720, 80), (760, 80), (800, 80)])
            gate = MicrophoneGate({"音量しきい値": 2500, "送信継続時間": 2000})
            filtered = timing.suppress(pcm(-raw), 1., 840)
            self.assertIsNone(gate.feed(filtered, playback=True, interruptible=True))

    def test_saturation_counts_individual_samples_separately_from_40ms_frames(self):
        gain = PlaybackGain()
        gain.begin(True)
        spike = pack("<hhhh", -32768, 32767, -32767, 32766) + bytes(PCM_BYTES - 8)
        for raw, level, frame in [(32768, .01, spike), (32768, .7, spike), (2500, .7, pcm(2500))]:
            gain.observe(raw, level, frame)
        self.assertEqual((gain.frames, gain.clipped, gain.clipped_samples), (2, 1, 3))
        gain.begin(False)
        gain.observe(32768, .6, spike)
        self.assertEqual((gain.frames, gain.clipped, gain.clipped_samples), (0, 0, 0))

    def test_duplex_gain_uses_repeated_clipping_only_and_recovers_one_step_at_a_time(self):
        gain = PlaybackGain()
        def completed(peak, count=20, enabled=True, reference=.6):
            applied = gain.begin(enabled)
            for _ in range(count):
                gain.observe(peak, reference)
            gain.finish()
            return applied

        self.assertEqual(completed(32768, count=1), 100)
        self.assertEqual(completed(32768, reference=.01), 100)
        self.assertEqual(completed(32768, enabled=False), 100)
        self.assertEqual([completed(32767) for _ in range(5)], [100, 70, 50, 50, 50])
        self.assertEqual(completed(32768, enabled=False), 100)
        self.assertEqual([completed(9000) for _ in range(4)], [50, 50, 50, 70])
        self.assertEqual(completed(19000), 70)
        gain.begin(True)
        for _ in range(30):
            gain.observe(32768, .9)
        # 読み上げ途中で止まったときは学習しない。
        self.assertEqual(gain.begin(True), 70)

    def test_wav_format_and_size_are_strict(self):
        valid = wav(pcm(2000))
        check_wav(valid)
        check_wav(wav(bytes(MAX_WAV - 44)))
        for bad in (b"", wav(b""), valid[:-1], valid[:-2], valid + b"00", wav(bytes(MAX_WAV - 42)),
                    valid.replace(b"RIFF", b"RIFX"), valid[:22] + b"\x02" + valid[23:],
                    valid[:24] + pack("<I", 24000) + valid[28:]):
            with self.assertRaises(ValueError):
                check_wav(bad)

    def test_spectrum_has_64_bins_low_to_high_and_silence_is_zero(self):
        self.assertEqual(spectrum(pcm(0)), [0] * 64)
        for index in (2, 13, 51):
            sample = pack("<128h", *(round(2000 * sin(2*pi*index*i/128)) for i in range(128)))
            levels = spectrum(sample)
            self.assertEqual(levels.index(max(levels)), index)
            self.assertLessEqual(max(levels), 255)
            self.assertGreater(max(levels), max(spectrum(pcm(25))))


class HardwareAnnouncements(unittest.IsolatedAsyncioTestCase):
    async def test_boot_sets_only_q5_and_speaks_without_application_or_microphone(self):
        from piecar_stream import HardwareVoice, NOTICES, voice_wav
        s = Session(Control(MockMotor()))
        s.suspended.update(("スピーカー", "マイク"))
        speaker = {"スピーカー": "plughw:1,0"}
        events = []
        async def play(device, data, started):
            self.assertEqual(device, speaker["スピーカー"])
            check_wav(data)
            events.append(data)
        voice = HardwareVoice(s)
        with patch("piecar_stream.usb_audio_devices", return_value=speaker), \
             patch("piecar_stream._usb_id", return_value="1233:1719"), \
             patch("piecar_stream._set_q5_volume") as level, patch("piecar_stream.play_wav", play):
            for name in NOTICES:
                voice.say(name)
            self.assertTrue(voice.speaking())
            await voice.wait()
            self.assertEqual(events, [voice_wav(name) for name in NOTICES])
            level.assert_awaited_once_with(s, speaker, "1233:1719", 30, boot=True)
        self.assertIsNone(s.audio)
        self.assertEqual(s.control.wheel_outputs, (0, 0))
        self.assertEqual([r["音源"] for r in s.history._snapshot(True) if r["イベント"] == "基本音声完了"], list(NOTICES))

    async def test_missing_speaker_other_usb_and_alsa_failure_do_not_affect_control(self):
        from piecar_stream import HardwareVoice, NOTICES
        s = Session(Control(MockMotor()))
        voice = HardwareVoice(s)
        with patch("piecar_stream.usb_audio_devices", return_value={}) as detect, \
             patch("piecar_stream._usb_id", return_value="1233:1718"), \
             patch("piecar_stream._set_q5_volume") as level, patch("piecar_stream.play_wav") as play:
            for name in NOTICES:
                voice.say(name)
            await voice.wait()
            play.assert_not_awaited()
            self.assertFalse(any(x["レベル"] != "INFO" for x in s.history._snapshot(False)))
            detect.return_value = {"スピーカー": "plughw:2,0"}
            play.side_effect = [FileNotFoundError(), None, OSError()]
            for name in NOTICES:
                voice.say(name)
            await voice.wait()
            level.assert_not_awaited()
            self.assertEqual(play.await_count, 3)
        self.assertEqual(s.control.wheel_outputs, (0, 0))

    async def test_normal_greeting_waits_for_connected_notice_and_never_cancels_it(self):
        from piecar_stream import HardwareVoice, voice_wav
        s = Session(Control(MockMotor()))
        s.voice = HardwareVoice(s)
        audio = VehicleAudio(s, {"スピーカー": SPEAKER})
        pending, release = asyncio.Event(), asyncio.Event()
        played = []
        async def play(device, data, started):
            played.append(data)
            pending.set()
            await release.wait()
        with patch("piecar_stream.usb_audio_devices", return_value=audio.devices), \
             patch("piecar_stream.play_wav", play):
            s.voice.say("接続しました")
            await asyncio.wait_for(pending.wait(), 2)
            normal = asyncio.create_task(audio._play(None, greeting=True))
            await asyncio.sleep(.02)
            self.assertEqual(played, [voice_wav("接続しました")])
            release.set()
            await s.voice.wait()
            self.assertEqual(await normal, {})
            self.assertEqual(played, [voice_wav("接続しました"), greeting_wav()])


class AudioLogs(unittest.IsolatedAsyncioTestCase):
    async def test_brief_reconnect_preserves_only_confirmed_duplex_gain_for_same_q5_pair(self):
        from piecar_stream import report_usb_audio
        now = 10.
        state = Session(Control(MockMotor()), clock=lambda: now)
        state.history = Mock()
        devices = {"マイク": MIC, "スピーカー": MIC}

        async def attach(**changed):
            rows = []
            for name, percent in (("マイク", 100), ("スピーカー", 30)):
                fields = {"USB識別子": "1233:1719", "カード番号": 2, "PCM番号": 0,
                          "最小音量％": percent, "最大音量％": percent}
                if name == "スピーカー":
                    fields.update(changed)
                rows.append((name, "USB機器確認", fields))
            with patch("piecar_stream._usb_status", return_value=rows):
                await report_usb_audio(state, devices)
            return VehicleAudio(state, devices).gain

        def completed(gain, level):
            gain.begin(True)
            for _ in range(20):
                gain.observe(level, .6)
            gain.finish(now)

        first = await attach()
        completed(first, 32768)
        first.begin(True)
        for _ in range(20):
            first.observe(32768, .6)  # この発話は通信断で中断。
        now += 65
        second = await attach()
        self.assertIsNot(first, second)
        self.assertEqual(second.clipped, 0)
        self.assertEqual(second.begin(False), 100)
        self.assertEqual(second.begin(True), 70)
        completed(second, 32768)
        now += 20
        self.assertEqual((await attach()).begin(True), 50)
        now += 161
        self.assertEqual((await attach()).begin(True), 100)
        for change in ({"USB識別子": "0000:0000"}, {"カード番号": 3}, {"PCM番号": 1},
                       {"最大音量％": 45}, {"最小音量％": None}, {"全ミュート": True}):
            completed(await attach(), 32768)
            self.assertEqual((await attach(**change)).begin(True), 100, change)
            self.assertEqual((await attach()).begin(True), 100, change)

    async def test_speaker_test_writes_only_matching_playback_and_verifies_levels(self):
        import subprocess
        from piecar_stream import _set_q5_volume, _playback_control, _usb_status
        state = Session(Control(MockMotor()))
        before = ("Simple mixer control 'Speaker',0\n  Capabilities: pvolume pswitch\n"
                  "  Front Left: Playback 0 [0%] [on]\n  Front Right: Playback 0 [0%] [on]\n"
                  "Simple mixer control 'Mic',0\n  Capabilities: cvolume cswitch\n"
                  "  Mono: Capture 30 [100%] [on]\n")
        after = before.replace("Playback 0 [0%]", "Playback 10 [30%]")
        for invalid in ("", before * 2, before.replace("pvolume", "volume"), before.replace("Speaker", "Mic")):
            with self.assertRaises(OSError):
                _playback_control(invalid)
        with tempfile.TemporaryDirectory() as folder, patch("piecar_stream.ASOUND", Path(folder)):
            card = Path(folder) / "card2"
            (card / "pcm0p").mkdir(parents=True)
            (card / "pcm0c").mkdir()
            ident = card / "usbid"
            ident.write_text("1233:1719\n", encoding="ascii")
            devices = usb_audio_devices()
            proc = Mock(returncode=0, wait=AsyncMock(return_value=0))
            with patch("piecar_stream._mixer_snapshot", side_effect=[(before, {}), (after, {})]), \
                 patch("piecar_stream.asyncio.create_subprocess_exec", return_value=proc) as run:
                await _set_q5_volume(state, devices, "1233:1719", 30)
                run.assert_awaited_once_with("amixer", "-q", "-c", "2", "sset", "Speaker,0", "playback",
                                             "30%", stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                             stderr=subprocess.DEVNULL)
            with patch("piecar_stream._mixer_snapshot", return_value=(after, {})):
                mic, speaker = _usb_status(devices)
            self.assertEqual(mic[2]["最大音量％"], 100)
            self.assertEqual(speaker[2]["最大音量％"], 30)
            self.assertEqual(speaker[2]["USB識別子"], "1233:1719")
            self.assertEqual(speaker[2]["製品名"], "Q5+")
            with patch("piecar_stream.asyncio.create_subprocess_exec") as run:
                with self.assertRaises(ValueError):
                    await _set_q5_volume(state, devices, "1233:1719", 80)
                ident.write_text("1233:1710", encoding="ascii")
                with self.assertRaises(OSError):
                    await _set_q5_volume(state, devices, "1233:1719", 30)
                run.assert_not_awaited()

    def test_alsa_diagnostics_only_read_levels_and_never_log_command_output(self):
        import subprocess
        from piecar_stream import _usb_status
        data = (b"Simple mixer control 'Speaker',0\n"
                b"  Front Left: Playback 12 [60%] [-10.00dB] [off]\n"
                b"  Front Right: Playback 16 [80%] [-2.00dB] [off]\n"
                b"Simple mixer control 'Mic',0\n"
                b"  Mono: Playback 0 [0%] [-60.00dB] [on]\n"
                b"  Mono: Capture 5 [25%] [-30.00dB] [on]\n")
        with patch("piecar_stream.subprocess.run", return_value=Mock(returncode=0, stdout=data)) as run:
            mic, speaker = _usb_status({"マイク": MIC, "スピーカー": MIC})
        run.assert_called_once_with(["amixer", "-c", "2", "scontents"], timeout=.6,
                                    stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        self.assertEqual(mic[2]["最大音量％"], 25)
        self.assertFalse(mic[2]["全ミュート"])
        self.assertEqual((speaker[2]["最小音量％"], speaker[2]["最大音量％"]), (60, 80))
        self.assertTrue(speaker[2]["全ミュート"])
        self.assertNotIn("Front Left", str(speaker))
        with patch("piecar_stream.subprocess.run", side_effect=FileNotFoundError):
            mic, speaker = _usb_status({"スピーカー": SPEAKER})
        self.assertEqual(mic[1], "USB未接続")
        self.assertFalse(speaker[2]["ミキサー取得"])
        self.assertNotIn("全ミュート", speaker[2])
        self.assertEqual(speaker[2]["PCM番号"], 1)

    def test_compact_and_full_audio_logs_preserve_values_but_no_private_data(self):
        from piecar_history import History
        history = History()
        history.begin("BT", {"unixMs": 1750000000000, "offsetMinutes": 540})
        history.event("マイク", "USB機器確認", カード番号=2, PCM番号=0, ミキサー取得=False)
        history.event("スピーカー", "USB機器確認", カード番号=2, PCM番号=0, ミキサー取得=True,
                      USB識別子="1233:1719", 製品名="Q5+", 全ミュート=False, ミュート数=0,
                      **{"最小音量％": 30, "最大音量％": 30})
        history.event("スピーカー", "試験音量確認", USB識別子="1233:1719", **{"設定音量％": 30})
        history.event("スピーカー", "試験再生完了", 音源="試験音声", カード番号=2, PCM番号=0,
                      終了コード=0, 出力ピーク=22150, 音声ms=2610, 実行ms=2790, 再生中入力ピーク=None)
        history.event("マイク", "入力開始", 継続ms=2000, しきい値=2500)
        history.event("マイク", "入力集計", 入力ピーク=312, 抑制後ピーク=250, 環境音=200, 判定値=2700, 区間ms=5000)
        history.event("マイク", "発話検出", 発話番号=34, 再生除外=False, 入力ピーク=8123)
        history.event("マイク", "音声割込", 発話番号=34, 要求番号=2, 入力ピーク=8123, 抑制後ピーク=5000,
                      判定値=4820, 要求後ms=785, 再生開始後ms=380, 補正量=3123, 内容="secret-test")
        history.event("スピーカー", "受信音声再生完了", 要求番号=1, 飽和ms=240, 飽和サンプル数=16,
                      ゲイン判定ms=1840, 語間補正ms=90, 連続照合補正ms=30, **{"再生ゲイン％": 70})
        history.event("スピーカー", "オウム返し再生完了", 音源="オウム返し", 発話番号=34, カード番号=3, PCM番号=1,
                      終了コード=0, 出力ピーク=8123, 音声ms=1270, 実行ms=1321, 再生中入力ピーク=321,
                      任意="secret-test", 理由="secret-test")
        for _ in range(80):
            history.event("前方距離計", "測定集計", 正常=105)
        for compact in (True, False):
            reader = history.reader(compact=compact)
            result, n = [], 1
            while n:
                page = reader.read(n)
                result.extend(page["entries"])
                if compact:
                    self.assertLessEqual(len(json.dumps(page, separators=(",",":"), ensure_ascii=False).encode()), 480)
                n = page["next"]
            self.assertNotIn("secret-test", str(result))
            found = {row["イベント"]: row for row in result}
            self.assertEqual(found["発話検出"]["発話番号"], 34)
            self.assertEqual(found["音声割込"]["抑制後ピーク"], 5000)
            self.assertEqual(found["音声割込"]["要求後ms"], 785)
            self.assertEqual(found["音声割込"]["再生開始後ms"], 380)
            self.assertEqual(found["音声割込"]["補正量"], 3123)
            self.assertEqual(found["受信音声再生完了"]["飽和サンプル数"], 16)
            self.assertEqual(found["受信音声再生完了"]["ゲイン判定ms"], 1840)
            self.assertEqual(found["受信音声再生完了"]["連続照合補正ms"], 30)
            self.assertEqual(found["受信音声再生完了"]["語間補正ms"], 90)
            self.assertEqual(found["受信音声再生完了"]["再生ゲイン％"], 70)
            self.assertEqual(found["受信音声再生完了"]["飽和ms"], 240)
            self.assertEqual(found["オウム返し再生完了"]["再生中入力ピーク"], 321)
            self.assertEqual(found["入力集計"]["判定値"], 2700)
            self.assertEqual(found["入力集計"]["環境音"], 200)
            self.assertEqual(found["USB機器確認"]["カード番号"], 2)
            self.assertEqual(found["USB機器確認"]["USB識別子"], "1233:1719")
            self.assertEqual(found["USB機器確認"]["製品名"], "Q5+")
            self.assertEqual(found["試験音量確認"]["設定音量％"], 30)
            self.assertEqual(found["試験再生完了"]["音源"], "試験音声")

    async def test_record_and_play_levels_are_associated_and_alsa_failure_is_reported(self):
        from piecar_stream import _AudioExit
        state = Session(Control(MockMotor(), lambda: Reading(80., "00000")))
        state.owner = "BT"
        audio = VehicleAudio(state, {"マイク": MIC, "スピーカー": SPEAKER})
        audio.configure(マイク("音声仕様を取得", {}, {}))
        audio.greeted = True
        played = asyncio.Event()

        async def frames(device):
            for value in [200]*125 + [9200]*24 + [0]*50 + [9200]*25 + [0]*50:
                yield pcm(value)
            await asyncio.Event().wait()

        async def speaker(device, data, started):
            started(Mock(returncode=0))
            played.set()
            raise _AudioExit(17)

        with patch("piecar_stream.usb_audio_devices", return_value=audio.devices), \
             patch("piecar_stream.microphone_frames", frames), patch("piecar_stream.play_wav", speaker):
            self.assertTrue(audio.set_echo(True))
            try:
                await asyncio.wait_for(played.wait(), 2)
                await audio.playback
                self.assertEqual(audio.echo_state, "利用不可")
            finally:
                task = audio.capture
                audio.close()
                await asyncio.gather(task, return_exceptions=True)
        rows = state.history._snapshot(False)
        found = {row["イベント"]: row for row in rows}
        self.assertEqual([r["入力ピーク"] for r in rows if r["イベント"] == "入力集計"], [200, 9200])
        self.assertEqual([r["返送対象"] for r in rows if r["イベント"] == "発話終了"], [False, True])
        self.assertEqual([r["判定値"] for r in rows if r["イベント"] == "発話検出"], [2700, 2500])
        self.assertEqual(found["短音除外"]["音声ms"], 960)
        self.assertNotEqual(found["短音除外"]["発話番号"], found["発話終了"]["発話番号"])
        self.assertTrue(found["発話終了"]["返送対象"])
        self.assertEqual(found["音声再生失敗"]["発話番号"], found["発話検出"]["発話番号"])
        self.assertEqual(found["音声再生失敗"]["終了コード"], 17)
        self.assertEqual(found["音声再生失敗"]["レベル"], "WARNING")
        self.assertEqual(found["再生要求"]["出力ピーク"], 9200)
        self.assertEqual(found["再生要求"]["音声ms"], 1120)


class MotionAudio(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.now = 10.
        clock = lambda: self.now
        self.control = Control(MockMotor(), lambda: Reading(80., "00000"), clock)
        self.state = Session(self.control, clock=clock)
        self.state.history = Mock()
        self.audio = VehicleAudio(self.state, {"マイク": MIC, "スピーカー": SPEAKER})
        self.audio.configure(マイク("音声仕様を取得", {}, {}))
        self.audio.writer = Mock(drain=AsyncMock())
        self.audio.writer.is_closing.return_value = False

    async def stream(self, samples):
        async def frames(device):
            self.assertEqual(device, MIC)
            for sample in samples:
                yield pcm(sample)
            self.audio.writer.is_closing.return_value = True
            yield pcm(0)

        with patch("piecar_stream.microphone_frames", frames), patch(
                "piecar_stream.usb_audio_devices", return_value={"マイク": MIC}):
            await self.audio._capture()
        return [unpack(">II", call.args[0][:8]) for call in self.audio.writer.write.call_args_list]

    async def test_compensate_short_output_peaks_missed_by_fft_and_usb_delay(self):
        # 40 ms の最初の 1 サンプルだけに出る音は、表示用の FFT に入らない。
        spike = pack("<h", -18000) + bytes(PCM_BYTES - 2)
        self.audio.wav = wav(pcm(0) + spike + pcm(0) * 8)
        self.audio._started(Mock())
        self.assertEqual(self.audio._output_level(), 0.)
        self.assertFalse(any(spectrum(spike, playback=True)))
        self.now += .245  # 一時的な入力休止中に通過した音の 200 ms 後。
        level = self.audio._output_level()
        self.assertEqual(level, 18000 / 32768)
        self.assertEqual(suppress_echo(pcm(27000), level), pcm(0))
        self.assertEqual(suppress_echo(pcm(29500), level), pcm(2500))
        self.now += .040
        self.assertEqual(self.audio._output_level(), 0.)
        self.now += 1
        self.assertEqual(self.audio._output_level(), 0.)

    async def test_voice_before_output_cancels_the_pending_wav_without_a_playback_time(self):
        self.assertTrue(self.audio.request(7))
        playing = self.audio.remote_playback
        self.now += .135
        packets = await self.stream([3400])
        await asyncio.gather(playing, return_exceptions=True)
        self.assertIsNone(self.audio.pending)
        self.assertEqual(packets[1], (1, LOUD | PCM_BYTES))
        event, = [c.kwargs for c in self.state.history.event.call_args_list if c.args[1] == "音声割込"]
        self.assertEqual((event["要求番号"], event["要求後ms"], event["補正量"]), (7, 135, 0))
        self.assertNotIn("再生開始後ms", event)

    async def test_mic_stops_remote_speaker_without_waiting_for_speech_or_pc(self):
        self.assertTrue(self.audio.request(9))
        playing = self.audio.remote_playback
        self.now += .205
        self.audio._started(Mock(returncode=None))
        self.now += .180
        output = self.audio.output
        def samples():
            yield 3999
            output.kill.assert_not_called()
            yield 4000
            output.kill.assert_called_once()
            self.assertTrue(playing.cancelling())
            self.audio.quiet_until = self.now + .4
            yield 6000
            self.now += .5
            yield from [0] * 50
        with patch.object(self.audio, "_output_level", return_value=1000 / 32768):
            packets = await self.stream(samples())
        await asyncio.gather(playing, return_exceptions=True)
        self.assertEqual(packets[:3], [(0, 1), (1, LOUD | PCM_BYTES), (1, LOUD | PCM_BYTES)])
        self.assertEqual(packets[3:], [(1, PCM_BYTES)] * 50 + [(1, 0)])
        event, = [c.kwargs for c in self.state.history.event.call_args_list if c.args[1] == "音声割込"]
        self.assertEqual((event["要求後ms"], event["再生開始後ms"], event["補正量"]), (385, 180, 1500))
        self.assertEqual((event["抑制後ピーク"], event["判定値"]), (2500, 2500))

    async def test_first_voice_after_playback_has_its_own_clean_number(self):
        def samples():
            self.audio.quiet_until = self.now + .4
            yield 3104
            self.now += .5
            yield 2200
            yield 8100
            yield from [2000] * 50

        packets = await self.stream(samples())
        self.assertEqual(packets[:5], [(0, 1), (1, LOUD | NO_ECHO | PCM_BYTES),
                                      (1, NO_ECHO | PCM_BYTES), (1, 0), (2, LOUD | PCM_BYTES)])
        self.assertEqual(packets[5:], [(2, PCM_BYTES)] * 50 + [(2, 0)])

    async def test_wheels_interrupt_speech_without_sending_a_partial_command(self):
        def samples():
            yield 5000
            self.assertIsNone(self.control.start_motion("F", pwm_percent=20))
            self.audio.motion_started()
            self.assertIsNone(self.audio.meters()["マイク"]["レベル"])
            yield 30000
            self.now += 1
            yield 30000  # 保持中は最初の駆動時刻から何秒経っても送らない。
            self.control.halt(self.now)
            yield 30000
            self.now += .39
            yield 30000
            self.now += .02
            yield 6000  # 中断した声の続き。
            yield 0
            yield 2500  # 駆動音で検出基準を引き上げない。

        self.assertEqual(await self.stream(samples()), [
            (0, 1), (1, LOUD | PCM_BYTES), (0, 0), (0, 1), (2, LOUD | PCM_BYTES)])
        self.assertEqual([args.args[1] for args in self.state.history.event.call_args_list
                          if args.args[1] in ("駆動中の入力停止", "入力再開")], ["駆動中の入力停止", "入力再開"])

    async def test_pan_and_return_reset_delay_but_stationary_side_angle_can_listen(self):
        def samples():
            yield 0
            sonar = self.control.sonar
            for angle in (-15, 0, 15):
                sonar.start(angle)
                yield 18000
                self.assertIsNone(self.audio.meters()["マイク"]["レベル"])
                self.now += .5
                sonar.poll()
                yield 18000
                self.now += .35
                yield 18000
            self.now += .06
            self.assertEqual(sonar.angle, 15)
            yield 5000

        # 受信中の発話がなければ、確定済みの返答を消す中断通知も再通知も不要。
        self.assertEqual(await self.stream(samples()), [(0, 1), (1, LOUD | PCM_BYTES)])
        self.assertEqual([args.args[1] for args in self.state.history.event.call_args_list
                          if args.args[1] in ("駆動中の入力停止", "入力再開")], ["駆動中の入力停止", "入力再開"])

    async def test_sweep_and_short_move_between_frames_leave_speaker_playing(self):
        def samples():
            self.state.aligning = True
            yield 20000
            self.state.aligning = False
            yield 20000
            self.now += .45
            yield 0
            self.audio.wav = wav(pcm(8000))
            self.audio._started(Mock())
            self.audio.motion_started()
            yield 20000
            levels = self.audio.meters()
            self.assertIsNone(levels["マイク"]["レベル"])
            self.assertTrue(any(levels["スピーカー"]["レベル"]))
            self.now += .45
            self.audio.output = None
            yield 5000

        self.assertEqual(await self.stream(samples()), [(0, 1), (1, LOUD | PCM_BYTES)])


class AudioTLS(Fixture, unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        from hashlib import sha256
        self.use_realtime_loop()
        self.devices = {"マイク": MIC, "スピーカー": SPEAKER}
        self.samples = asyncio.Queue()
        self.frame_period = 0
        self.played = []
        self.started, self.finish = asyncio.Event(), asyncio.Event()
        self.player = Mock(returncode=None)
        self.writers = []
        self.state = Session(Control(MockMotor(), lambda: Reading(34.3, "00000", 5, 2000)), lcd=Mock())
        self.state.mode = "drive-v4"
        self.enterContext(patch("serve.connect_sonar"))
        self.enterContext(patch("serve.usb_audio_devices", return_value=self.devices))
        self.enterContext(patch("piecar_stream.usb_audio_devices", return_value=self.devices))
        self.enterContext(patch("piecar_stream.microphone_frames", self.frames))
        self.enterContext(patch("piecar_stream.play_wav", self.play))
        self.stages = []
        self.next_id = 0
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(self.cert, self.key)
        self.client = ssl.create_default_context(cafile=str(self.cert))
        serve = handler(self.state, TOKEN, self.stages.append, lambda: self.store,
                        second={"照合値": sha256(b"b"*43).hexdigest()})
        self.server = await asyncio.start_server(serve, "127.0.0.1", 0, ssl=tls, limit=MAX_LINE)
        self.port = self.server.sockets[0].getsockname()[1]

    async def asyncTearDown(self):
        for writer in self.writers:
            writer.close()
        self.server.close()
        await self.server.wait_closed()
        for _ in range(150):
            if self.stages.count("control authenticated") == self.stages.count("control closed"):
                break
            await asyncio.sleep(.02)
        self.assertEqual(self.stages.count("control authenticated"), self.stages.count("control closed"))
        self.assertIsNone(self.state.audio)
        self.assertEqual(self.state.control.motor.motion, (0, 0))

    async def frames(self, device):
        self.assertEqual(device, MIC)
        while True:
            sample = await self.samples.get()
            if sample is None:
                raise OSError("unplugged")
            if self.frame_period:
                await asyncio.sleep(self.frame_period)
            yield pcm(sample)

    async def play(self, device, data, started):
        self.assertEqual(device, SPEAKER)
        check_wav(data)
        self.played.append(data)
        started(self.player)
        if data == greeting_wav():
            return
        self.started.set()
        await self.finish.wait()

    async def dial(self, role, token=TOKEN, **fields):
        reader, writer = await asyncio.open_connection("127.0.0.1", self.port, ssl=self.client,
                                                       server_hostname="aidiy-piecar")
        self.writers.append(writer)
        writer.write(encode(dict(role=role, token=token, protocol=PROTOCOL, version=VERSION, **fields)))
        await writer.drain()
        return reader, writer

    async def request(self, method, expect=None, **fields):
        self.next_id += 1
        self.writer.write(encode(dict(id=self.next_id, method=method, **fields)))
        await self.writer.drain()
        reply = json.loads(await asyncio.wait_for(self.reader.readline(), 2))
        self.assertEqual(reply["id"], self.next_id)
        if expect:
            self.assertEqual(reply["result"], "NG", reply)
            self.assertEqual(reply["error"]["code"], expect)
            return
        self.assertEqual(reply["result"], "OK", reply)
        return reply["data"]

    async def connect(self):
        self.reader, self.writer = await self.dial("control")
        self.ident = json.loads(await asyncio.wait_for(self.reader.readline(), 5))["session"]
        catalog = await self.request("listDevices", includeLifecycle=True, includeInit=True, includeModules=True)
        self.assertEqual({"マイク", "スピーカー"} & catalog["devices"].keys(), self.devices.keys())
        for name in self.devices:
            self.assertTrue(all(catalog["devices"][name][key] for key in ("init", "start", "stop", "module")))
            spec = await self.request("executeCommand", device=name, command="音声仕様を取得", params={})
            self.assertEqual(spec["サンプリング周波数"], 16000)
        await self.request("heartbeat")

    async def audio(self):
        self.mic, self.out = await self.dial("audio", audio=AUDIO_FORMAT, session=self.ident)
        if "マイク" in self.devices:
            self.samples.put_nowait(0)
            self.assertEqual(await self.header(), (0, 1))
        else:
            for _ in range(30):
                if self.state.audio.writer:
                    break
                await asyncio.sleep(.005)
            self.assertIsNotNone(self.state.audio.writer)

    async def header(self):
        return unpack(">II", await asyncio.wait_for(self.mic.readexactly(8), 1))

    async def play_command(self, number, expect=None):
        token = (await self.request("heartbeat"))["sync"]
        return await self.request("executeCommand", expect, device="スピーカー", command="再生",
                                  params={"音声番号": number}, sync=token)

    def transfer(self, number, value):
        self.out.write(pack(">II", number, len(value)) + value)

    async def test_data_socket_alone_never_starts_playback_and_cannot_take_control(self):
        await self.connect()
        await self.play_command(1, "PRECONDITION")
        for token, ident in (("b"*43, self.ident), (TOKEN, "old")):
            other, _ = await self.dial("audio", token, audio=AUDIO_FORMAT, session=ident)
            self.assertEqual(await asyncio.wait_for(other.read(), 1), b"")
        await self.audio()
        other, _ = await self.dial("audio", audio=AUDIO_FORMAT, session=self.ident)
        self.assertEqual(await asyncio.wait_for(other.read(), 1), b"")
        self.transfer(1, wav(pcm(9000)))
        self.assertEqual(await asyncio.wait_for(self.mic.read(), 1), b"")
        self.assertFalse(self.played)
        self.assertIn("sync", await self.request("heartbeat"))

    async def test_speaker_check_uses_standard_action_and_only_local_assets(self):
        await self.connect()
        self.finish.set()
        with patch("piecar_stream._set_q5_volume", new_callable=AsyncMock) as prepare, \
             patch("piecar_stream._q5_output", return_value=3):
            sync = (await self.request("heartbeat"))["sync"]
            reply = await self.request("executeCommand", device="スピーカー", command="試験再生",
                                       params={"USB識別子": "1233:1719", "再生音量": 30}, sync=sync)
            await asyncio.wait_for(self.started.wait(), 1)
            for _ in range(25):
                status = await self.request("getActionStatus", device="スピーカー", action=reply["action"])
                if status["state"] != "running":
                    break
                await asyncio.sleep(.02)
            self.assertEqual(status["state"], "completed")
            prepare.assert_awaited_once_with(self.state, self.devices, "1233:1719", 30)
        self.assertEqual(self.played, [greeting_wav(test=True)])
        check_wav(self.played[0])
        self.assertTrue(self.played[0][44:].startswith(greeting_wav()[44:] + bytes(16000)))
        self.assertGreater(len(self.played[0]), len(greeting_wav())+16000)
        self.assertFalse(self.state.audio.echo)

    async def test_action_status_and_echo_reduction_and_single_use(self):
        await self.connect()
        await self.audio()
        action = await self.play_command(7)
        self.assertEqual(action["state"], "running")
        target = dict(device="スピーカー", action=action["action"])
        await self.play_command(8, "BUSY")
        # JSON の行長制限を超える最大サイズでも音声だけの転送として処理する。
        value = wav(pcm(2048) * 300)
        self.assertEqual(len(value), MAX_WAV)
        self.transfer(7, value)
        await asyncio.wait_for(self.started.wait(), 1)
        self.samples.put_nowait(3500)  # 出力の1.5倍を減算するとしきい値未満。
        for _ in range(30):
            if self.state.audio.output_mic_peak == 3500:
                break
            await asyncio.sleep(.005)
        self.assertEqual(self.state.audio.output_mic_peak, 3500)
        self.assertEqual(self.state.audio.sequence, 0)
        self.player.kill.assert_not_called()
        levels = (await self.state.robot.modules.collect())["掲示板"]
        self.assertTrue(max(levels["マイク"]["レベル"]) > 0)
        self.assertTrue(max(levels["スピーカー"]["レベル"]) > 0)
        self.transfer(7, value)
        self.finish.set()
        await asyncio.wait_for(self.state.audio.playback, 1)
        result = await self.request("getActionStatus", **target)
        self.assertEqual(result, dict(action=action["action"], state="completed", value={}, remainingMs=0))
        await self.play_command(7, "PRECONDITION")
        self.assertEqual(self.played, [value])

    async def test_filtered_voice_stops_remote_playback_and_keeps_first_frame_over_tls(self):
        await self.connect()
        await self.audio()
        action = await self.play_command(7)
        self.transfer(7, wav(pcm(2048) * 30))
        await asyncio.wait_for(self.started.wait(), 1)
        self.samples.put_nowait(3500)
        self.samples.put_nowait(-8000)
        self.assertEqual(await self.header(), (1, LOUD | PCM_BYTES))
        amount = round(2048 * 1.5)
        self.assertEqual(await self.mic.readexactly(PCM_BYTES), pcm(-8000 + amount))
        await self.state.audio.wait_stopped()
        self.player.kill.assert_called_once_with()
        result = await self.request("getActionStatus", device="スピーカー", action=action["action"])
        self.assertEqual(result["state"], "blocked")
        self.assertEqual(result["reason"], "音声の再生中止")

    async def test_repeated_mic_saturation_adjusts_next_wav_only_over_tls(self):
        await self.connect()
        await self.audio()
        value = wav(pcm(-24000) * 25)
        for number in (1, 2):
            self.started.clear()
            self.finish.clear()
            action = await self.play_command(number)
            self.transfer(number, value)
            await asyncio.wait_for(self.started.wait(), 1)
            audio = self.state.audio
            # 2 回目は実際の再生だけを小さくして、回り込みの補正は弱めない。
            self.assertEqual(audio._output_level(), 24000 / 32768)
            self.assertEqual(audio._output_bars(audio.session.clock()),
                             spectrum(self.played[-1][44:44 + PCM_BYTES], playback=True))
            for _ in range(16):
                self.samples.put_nowait(-32768)
            for _ in range(60):
                if audio.gain.clipped == 16:
                    break
                await asyncio.sleep(.005)
            self.assertEqual(audio.gain.clipped, 16)
            self.finish.set()
            await asyncio.wait_for(self.state.audio.playback, 1)
            self.assertIsNone(audio.echo_timing)
            result = await self.request("getActionStatus", device="スピーカー", action=action["action"])
            self.assertEqual(result["state"], "completed")
        self.assertEqual(self.played, [value, wav(pcm(-16800) * 25)])
        self.assertEqual(self.state.audio.sequence, 0)

    async def test_cancel_preempts_transfer_stop_kills_playback_and_lock_blocks_start(self):
        await self.connect()
        await self.audio()
        action = await self.play_command(1)
        status = await self.request("cancelAction", device="スピーカー", action=action["action"])
        self.assertEqual(status["state"], "cancelled")
        self.transfer(1, wav(pcm(8000)))
        await self.play_command(2)
        self.transfer(2, wav(pcm(9000)))
        await asyncio.wait_for(self.started.wait(), 1)
        await self.request("executeCommand", device="スピーカー", command="停止", params={})
        self.player.kill.assert_called_once_with()
        self.assertFalse(self.state.audio.playing)
        self.assertEqual(self.played, [wav(pcm(9000))])
        await self.request("executeCommand", device="車体", command="強制停止", params={})
        await self.play_command(3, "STOP_LOCKED")

    async def test_mic_pause_resets_incomplete_segment_and_restart_uses_new_number(self):
        del self.devices["スピーカー"]
        await self.connect()
        await self.audio()
        self.samples.put_nowait(6000)
        self.assertEqual(await self.header(), (1, LOUD | PCM_BYTES))
        self.assertEqual(await self.mic.readexactly(PCM_BYTES), pcm(6000))
        await self.request("stop", device="マイク")
        self.samples.put_nowait(7000)
        self.assertEqual(await self.header(), (0, 0))
        self.assertIsNone(self.state.audio.meters()["マイク"]["レベル"])
        await self.request("start", device="マイク", sync=(await self.request("heartbeat"))["sync"])
        self.samples.put_nowait(8000)
        self.assertEqual(await self.header(), (0, 1))
        self.assertEqual(await self.header(), (2, LOUD | PCM_BYTES))
        self.assertEqual(await self.mic.readexactly(PCM_BYTES), pcm(8000))
        self.samples.put_nowait(None)
        self.assertEqual(await self.header(), (0, 0))
        await self.request("heartbeat")

    async def test_speaker_only_invalid_wav_and_missing_output_do_not_disable_control(self):
        del self.devices["マイク"]
        await self.connect()
        await self.audio()
        for n in (1, 2):
            action = await self.play_command(n)
            if n == 2:
                self.devices.pop("スピーカー")
            self.transfer(n, bytes(100) if n == 1 else wav(pcm(8000)))
            await asyncio.wait_for(self.state.audio.playback, 1)
            status = await self.request("getActionStatus", device="スピーカー", action=action["action"])
            self.assertEqual(status["state"], "blocked")
        self.assertEqual(self.played, [])
        self.assertIn("sync", await self.request("heartbeat"))

    async def test_without_usb_the_standard_control_and_camera_remain_available(self):
        self.devices.clear()
        await self.connect()
        self.assertIsNone(self.state.audio)
        await self.request("describeCommand", device="車載カメラ", command="映像仕様を取得")
        await self.request("executeCommand", device="車体", command="全体停止", params={})
        self.assertIn("sync", await self.request("heartbeat"))

    async def test_wav_timeout_never_plays_a_late_transfer_or_reuses_the_number(self):
        await self.connect()
        await self.audio()
        action = await self.play_command(1)
        # 通信の期限だけを更新する。音声転送の 2 秒は延長できない。
        for _ in range(10):
            await asyncio.sleep(.25)
            await self.request("heartbeat")
            if not self.state.audio.playing:
                break
        state = await self.request("getActionStatus", device="スピーカー", action=action["action"])
        self.assertEqual(state["state"], "blocked")
        self.transfer(1, wav(pcm(6000)))
        await self.play_command(1, "PRECONDITION")
        await self.play_command(2)
        self.transfer(2, wav(pcm(8000)))
        await asyncio.wait_for(self.started.wait(), 1)
        self.assertEqual(self.played, [wav(pcm(8000))])
        await self.request("executeCommand", device="車体", command="全体停止", params={})
        self.player.kill.assert_called_once_with()

    async def test_audio_truncation_is_isolated_and_disconnect_stops_playing(self):
        await self.connect()
        await self.audio()
        action = await self.play_command(1)
        self.out.write(pack(">II", 1, 2500) + b"RIFF")
        await self.out.drain()
        self.out.close()
        await self.out.wait_closed()
        for _ in range(30):
            if not self.state.audio.writer:
                break
            await asyncio.sleep(.01)
        self.assertFalse(self.played)
        status = await self.request("getActionStatus", device="スピーカー", action=action["action"])
        self.assertEqual(status["state"], "blocked")
        await self.audio()
        await self.play_command(2)
        self.transfer(2, wav(pcm(5100)))
        await asyncio.wait_for(self.started.wait(), 1)
        self.writer.close()
        await self.writer.wait_closed()
        self.assertEqual(await asyncio.wait_for(self.mic.read(), 1), b"")
        self.player.kill.assert_called_once_with()

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_node_monitor_and_local_echo_without_pilot_over_tls(self):
        await self.pilot_audio("オウム返し")

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_node_pilot_conversation_uses_standard_wav_without_motion_over_tls(self):
        await self.pilot_audio("AI自律", dialogue=True)

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_node_voice_pilot_uses_one_standard_motion_and_speaker_over_tls(self):
        await self.pilot_audio("AI自律")

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_voice_interruption_and_final_speech_over_tls(self):
        await self.pilot_audio("AI自律", interim=True)

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_echo_then_autonomous_reply_share_one_utterance_without_overlap(self):
        await self.pilot_audio("AI自律", together=True, dialogue=True)

    @unittest.skipUnless(shutil.which("node"), "requires Node.js")
    async def test_camera_and_microphone_off_start_and_toggle_over_tls(self):
        """標準 stop/start で受信を選別。オウム返しはカメラ・自律操縦ともオフで使える。"""
        script = """
const assert=require("node:assert/strict"),fs=require("node:fs");
const [root,dir,port]=process.argv.slice(1);
const {openTransport}=require(root+"/transport.cjs");
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const input=[],guides=[];
 const autonomy={available:()=>true,say:async(text,signal)=>{
   assert.equal(signal.aborted,false);
   guides.push(text);
   return Buffer.alloc(1280,3);
 }};
 const cfg={camera:false,mic:false,ca:fs.readFileSync(dir+"/piecar-wifi-cert.pem"),
     autonomy,
     token:"a".repeat(43),port:Number(port),programDir:dir,focused:()=>true,lowPower:.25,
     onAudio:pcm=>input.push(pcm.readInt16LE())};
 const t=await openTransport({remote:"127.0.0.1",local:"127.0.0.1"},cfg,r=>{if(r)console.error(r);});
 const until=async(test,label)=>{
   for(let n=0;n<250;n++){if(test(t.status()))return;await wait(20);}
   throw Error(label+" "+JSON.stringify([t.status().faces,t.status().audio,t.status().telemetry?.方向]));
 };
 let shown=0;
 const poll=setInterval(()=>{const f=t.frame(shown);if(f)t.acknowledge(shown=f.id);},25);
 try {
   await until(s=>s.telemetry?.方向==="停止","telemetry");
   assert.equal(t.status().audio.mic,false);
   assert.equal(t.status().cameraOn,false);
   assert.equal(t.status().micOn,false);
   assert.equal(t.status().video,null);
   assert.equal(t.frame(0),null);
   assert.equal(await t.echo(true),false);
   assert.equal(await t.pilot(true,false,false,"オフ",false),false);
   assert.equal(await t.media("マイク",true),true);
   await until(s=>s.audio?.mic,"mic restart");
   assert.equal(await t.audioMode("AI自律",true),false);
   assert.equal(await t.pilot(true,false,false,"AI自律",false),false);
   assert.equal(await t.echo(true),true);
   await until(s=>s.audio.echo==="待機中","local echo");
   assert.equal(t.status().faces.automatic,false);
   assert.equal(t.status().faces.enabled,false);
   assert.equal(shown,0);
   assert.equal(await t.media("マイク",false),true);
   await until(s=>s.audio.echo==="オフ"&&!s.audio.mic,"mute");
   assert.equal(t.status().faces.automatic,false);
   assert.equal(await t.media("マイク",true),true);
   await until(s=>s.audio?.mic,"unmute");
   assert.equal(await t.echo(true),true);
   await until(s=>s.audio.echo==="待機中","echo restored");
   assert.equal(await t.echo(false),true);
   assert.equal(await t.media("車載カメラ",true),true);
   await until(s=>shown>0&&s.telemetry?.映像確認,"image restart");
   // 自律操縦を開始しなくても選択時の案内だけは標準の再生指令で車体へ送る。
   assert.equal(t.status().faces.automatic,false);
   assert.equal(await t.audioMode("AIチャット",true),false);
   assert.equal(await t.audioMode("AI自律",true),true);
   await until(s=>s.audio.playing||s.audio.failed,"guide start");
   await until(s=>!s.audio.playing,"guide end");
   assert.equal(t.status().audio.failed,false);
   assert.equal(t.status().faces.automatic,false);
   assert.deepEqual(guides,["音声で車体の制御が可能です。"]);
   assert.equal(await t.audioMode("オフ",false),true);
   assert.equal(await t.media("車載カメラ",false),true);
   assert.equal(t.frame(0),null);
   assert.equal(t.status().video,null);
   assert.equal(t.status().audio.mic,true);
   assert.equal(t.status().telemetry.方向,"停止");
   assert.equal(input.length,0);
 } finally {clearInterval(poll);t.close();}
})().catch(e=>{console.error(e.message,e.stack);process.exitCode=1;});
"""
        self.finish.set()
        self.frame_period = .015
        self.enterContext(patch("piecar_camera.FaceFinder.find", return_value=None))
        # 音声 TLS の確立より早く次のオン指示が届くことがある。
        # ポーリングではなく、標準 stop/start で状態が変わった瞬間に記録する。
        changes = []
        switch = VehicleAudio.switch_microphone

        def observe_switch(audio):
            off = audio.session.suspended
            changes.append(("マイク" in off, "車載カメラ" in off, audio.connected))
            switch(audio)

        self.enterContext(patch.object(VehicleAudio, "switch_microphone", observe_switch))
        motor = self.state.control.motor
        drive = self.enterContext(patch.object(motor, "drive", wraps=motor.drive))
        drive_pair = self.enterContext(patch.object(motor, "drive_pair", wraps=motor.drive_pair))

        async def watch():
            while True:
                self.state.tick()
                if self.state.id and not self.state.preparing:
                    if self.state.audio and self.state.audio.writer:
                        if self.samples.empty():
                            self.samples.put_nowait(0)
                    if "車載カメラ" not in self.state.suspended:
                        self.state.publish(b"\xff\xd8test\xff\xd9")
                await asyncio.sleep(.025)

        task = asyncio.create_task(watch())
        try:
            process = await asyncio.create_subprocess_exec("node", "-e", script, ROOT, self.pc, str(self.port),
                                                          stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
            try:
                _, err = await asyncio.wait_for(process.communicate(), 25)
                self.assertEqual(process.returncode, 0, err.decode("utf-8", "replace"))
            finally:
                if process.returncode is None:
                    process.kill()
                    await process.wait()
            self.assertEqual([(mic, camera) for mic, camera, _ in changes],
                             [(True, True), (False, True), (True, True), (False, True)])
            self.assertFalse(changes[0][2], "音声 TLS の接続前にマイクを休止する")
            self.assertTrue(changes[2][2], "接続後の再休止も確認する")
            self.assertEqual(self.played, [greeting_wav(), wav(b"\x03" * 1280)])
            drive.assert_not_called()
            drive_pair.assert_not_called()
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)

    async def pilot_audio(self, mode, *, together=False, interim=False, dialogue=False):
        echo = together or mode == "オウム返し"
        # PC の制御・画像・音声は通常の通信。USB と AI の合成結果を模擬する。
        self.frame_period = FRAME_MS / 1000
        script = """
const assert=require("node:assert/strict"),fs=require("node:fs");
const root=process.argv[1],dir=process.argv[2],wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const robo=require(root+"/../../../protocol/robo_protocol.cjs");
const mode=process.argv[4],echo=process.argv[5]==="on",questions=[];
const interim=process.argv[6]==="on",steps=[],spokenLines=[],session=new AbortController();
const radio=mode==="オウム返し" ? "オフ" : mode;
const dialogue=process.argv[7]==="on";
const autonomy=interim ? require(root+"/voice-pilot.cjs").voicePilot({
  run:async(kind,wav,signal,observation,previous,history,step,incoming,speech)=>{
    if(kind==="check")return Buffer.from("READY");
    if(!steps.length)questions.push(wav);
    steps.push({kind,incoming,speech,wav,observation});
    const 発話="何が見える？";
    return Buffer.from(JSON.stringify(steps.length===1 ?
      {操作:"音声合成",発話,本文:"見てみるね。",呼出ID:"call_1"} :
      {操作:"会話",発話,応答:"窓が明るいね。"}));
  },
  typed:async()=>Buffer.from(JSON.stringify({操作:"見守り",発話:"好奇心旺盛な猫"})),
  speech:async(kind,text)=>{
    spokenLines.push(text.toString());
    const pcm=Buffer.alloc(1280*4);
    for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(spokenLines.length===1 ? 2800 : 3100,i);
    return pcm;
  },decode:data=>data,
}) : {
  available:()=>mode==="AI自律",
  reply:async (wav,signal,progress,execute,context)=>{
    assert.ok(Buffer.isBuffer(context.jpeg));
    assert.equal(context.jpeg.readUInt16BE(0),0xffd8);
    assert.deepEqual(context.sensors.ライン,[0,0,0,0,0]);
    assert.equal(context.sensors.方向,"停止");
    assert.ok(context.sensors.距離cm>0);
    questions.push(wav);
    if(!dialogue) {
      await wait(800); // 認識待ちの間に以前の同期番号が失効する。
      const result=await execute("右回転");
      assert.match(result,/右回転の指示/);
      await wait(900); // 合成待ち。操縦中と停止直後の疑似駆動音は PC に届かない。
    }
    const pcm=Buffer.alloc(1280*4);
    for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(3100,i);
    return pcm;
  }
};
const calls=[],received=[],monitored=[],client=robo.client;
robo.client=(...args)=>{
  const rpc=client(...args),request=rpc.request;
  rpc.request=async(method,fields,priority)=>{
    const result=await request(method,fields,priority);
    if(["マイク","スピーカー","操縦部","自律操縦"].includes(fields?.device) ||
      fields?.command==="リモコン設定を反映") calls.push({method,...fields,result});
    return result;
  };
  return rpc;
};
require(root+"/hands.cjs").handWorker=()=>({state:"ready",detect:(_id,_jpeg,cb)=>cb(0),close(){}});
const {openTransport}=require(root+"/transport.cjs");
const cfg={ca:fs.readFileSync(dir+"/piecar-wifi-cert.pem"),token:"a".repeat(43),port:Number(process.argv[3]),
  programDir:dir,focused:()=>true,lowPower:.25,autonomy,onAudio:pcm=>{received.push(pcm.readInt16LE());monitored.push(Buffer.from(pcm));}};
(async()=>{
 const t=await openTransport({remote:"127.0.0.1",local:"127.0.0.1"},cfg,reason=>{if(reason)console.error(reason);});
 let n=0;
 const poll=setInterval(()=>{const f=t.frame(n); if(f)t.acknowledge(n=f.id);},15);
 const until=async(test,message)=>{
   for(let i=0;i<350;i++){if(test(t.status()))return;await wait(20);}
   throw Error(message+" "+JSON.stringify([t.status().audio,t.status().faces,received.length,
     calls.map(c=>[c.method,c.command,c.result.state,c.result.reason])]));
 };
 try {
   await until(s=>s.telemetry?.映像確認 && s.audio?.mic && received.length>=51,"mic");
   assert.equal(t.status().audio.speaker,true);
   assert.equal(received[0],5000);
   assert.equal(calls.filter(c=>c.command==="再生"&&c.method==="executeCommand").length,0);
   if(interim){
     assert.ok(await autonomy.probe());
     autonomy.startConversation(session.signal);
     assert.ok(autonomy.repeat(true));
   }
   if(radio!=="オフ") {
     await until(s=>s.faces.ready&&!s.faces.voice.blocked,"display");
     assert.equal(await t.pilot(true,false,true,radio,true),true);
     assert.equal(t.status().faces.enabled,false);
     assert.ok(calls.some(c=>c.method==="executeCommand"&&c.command==="リモコン設定を反映"&&
       c.result.自律操縦 && !c.result.画像認識 && !c.result.顔追従 && c.result.音声解析==="AI自律"));
     if(interim){
       await until(()=>t.prompt().observation,"visible observation");
       const stoppedAt=performance.now();
       assert.equal(t.prompt(stoppedAt).observation,null);
       await until(()=>t.prompt(stoppedAt).observation,"fresh frame and range after stop");
       assert.ok(await autonomy.ask("好奇心旺盛な猫",session.signal,t.prompt()));
       assert.ok(autonomy.repeatActive());
     }
   }
   if(echo) assert.equal(await t.echo(true),true);
   assert.equal(t.status().audio.mode,radio);
   if(echo) await until(()=>calls.some(c=>c.command==="オウム返しを設定" && c.result.有効===true),"echo start");
   if(radio!=="オフ") await until(()=>calls.filter(c=>c.method==="getActionStatus"&&c.result.state==="completed").length>=(interim?2:1),"playback");
    // 車載のオウム返しだけは除外印付きで送信。受信WAVの補正後に小さい音は転送しない。
    const feedbackStart=51+25+50;
    await until(s=>received.length>=feedbackStart+Number(echo) && !s.audio.receiving && !s.audio.closed,"feedback");
   await wait(250);
   assert.equal(t.status().audio.failed,false);
   assert.equal(t.status().faces.automatic,radio!=="オフ");
   if(radio==="オフ") {
     assert.equal(t.status().faces.enabled,false);
     assert.ok(!calls.some(c=>c.method!=="describeCommand" && (c.device==="自律操縦" || c.command==="操縦")));
   }
   assert.deepEqual(received.slice(51,55),[6000,0,0,-7000]);
    assert.ok(received.slice(54,76).every(x=>x===-7000));
    assert.ok(received.slice(76,feedbackStart).every(x=>x===0));
    if(echo) {
      assert.ok(received[feedbackStart]>0);
      assert.ok(received.slice(feedbackStart+1).every(x=>x===0));
      assert.ok(received.length>=feedbackStart+(mode==="AI自律"?1:2) && received.length<feedbackStart+51);
    } else assert.equal(received.length,feedbackStart);
   assert.ok(!received.includes(18000));
   assert.equal(questions.length,mode==="オウム返し"?0:1);
   if(interim) {
     assert.equal(steps.length,2);
     assert.equal(steps[0].kind,"listen");
     assert.equal(steps[0].incoming.役割,"指定の役");
     assert.ok(steps[0].observation.jpeg.length>0);
     assert.equal(steps[1].speech.受理,true);
     assert.deepEqual(steps[0].wav,steps[1].wav);
     assert.deepEqual(spokenLines,["見てみるね。","窓が明るいね。"]);
     assert.ok(autonomy.repeatActive());
     assert.ok(!calls.some(c=>c.method==="executeCommand" && c.command==="操縦"));
   } else if(dialogue) {
     assert.equal(t.status().faces.voiceOnly,true);
     assert.ok(!calls.some(c=>c.method==="executeCommand" && c.command==="操縦"));
   } else if(mode==="AI自律") {
     assert.equal(t.status().faces.voiceOnly,true);
     const moves=calls.filter(c=>c.method==="executeCommand"&&c.device==="操縦部"&&c.command==="操縦");
     assert.equal(moves.length,1);
      assert.ok(!received.includes(18000));
     assert.ok(moves[0].sync>0);
     assert.deepEqual(moves[0].params,{左輪推力:.25,右輪推力:-.25,操縦秒数:.5});
     assert.ok(!calls.some(c=>c.method==="renewAction" || c.command==="観測を更新"&&c.method==="executeCommand"));
   }
   // 2回目の発話は、途中の無音2区間と語尾の余白3区間までが認識用の音。
   const spoken=Buffer.concat(monitored.slice(51,51+25+3));
   if(questions.length) {
     assert.equal(questions[0].toString("ascii",0,4),"RIFF");
      const start=44+5*1280;
      assert.equal(questions[0].readInt16LE(start),6000);
      assert.equal(questions[0].readInt16LE(start+3*1280),-7000);
     const tail=9*1280;
     assert.deepEqual(questions[0].subarray(start,questions[0].length-tail),spoken);
   }
   const actions=calls.filter(c=>c.method==="executeCommand" && c.command==="再生");
   assert.equal(actions.length,radio==="オフ" ? 0 : interim ? 2 : 1);
   if(interim) assert.deepEqual(actions.map(c=>c.params.音声番号),[2,3]);
   if(actions.length) {
     assert.equal(actions[0].params.音声番号,2);
     assert.ok(actions[0].sync>0);
     assert.equal(calls.find(c=>c.method==="getActionStatus").action,actions[0].result.action);
   }
   if(echo) {
     assert.equal(await t.echo(false),true);
     await until(s=>s.audio.echo==="オフ","echo stop");
     assert.equal(t.status().faces.automatic,radio!=="オフ");
   }
   if(radio!=="オフ") assert.equal(await t.pilot(false),true);
   if(echo) process.stdout.write(spoken);
 } finally {clearInterval(poll);session.abort();autonomy.close?.();t.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""

        motor_sound = False

        async def watch():
            nonlocal motor_sound
            step, tick = 0, 0
            while True:
                self.state.tick()
                if self.state.id and not self.state.preparing:
                    if tick % 6 == 0:
                        self.state.publish(b"\xff\xd8test\xff\xd9")
                    if step == 0 and self.state.audio.writer:
                        for n in [0, 5000] + [0] * 50:
                            self.samples.put_nowait(n)
                        step = 1
                    settings = self.state.faces.settings
                    if step == 1 and (self.state.audio.echo if echo else
                                      settings["自律操縦"] and settings["音声解析"] == "AI自律"):
                        step = 2
                        voice_at = tick + (48 if echo else 20)
                    if step == 2 and tick >= voice_at:
                        for n in [6000, 0, 0] + [-7000] * 22 + [0] * 50:
                            self.samples.put_nowait(n)
                        step = 3
                    if step == 3 and not motor_sound and self.state.control.direction is not None:
                        for n in [18000] * 6 + [0] * 6:
                            self.samples.put_nowait(n)
                        motor_sound = True
                    if step == 3 and self.started.is_set():
                        for n in [20000 if echo else 3500] + [0] * 50:
                            self.samples.put_nowait(n)
                        step = 4
                        stop_at = tick + 10
                    if step == 4 and tick >= stop_at:
                        self.finish.set()
                        step = 5
                tick += 1
                await asyncio.sleep(.02)

        task = asyncio.create_task(watch())
        try:
            with patch("piecar_camera.FaceFinder", side_effect=AssertionError("AI自律では顔検出しない")) as detector:
                process = await asyncio.create_subprocess_exec("node", "-e", script, ROOT, self.pc, str(self.port), mode, "on" if echo else "off",
                                                              "on" if interim else "off", "on" if dialogue else "off",
                                                              stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
                try:
                    monitored, err = await asyncio.wait_for(process.communicate(), 20)
                    self.assertEqual(process.returncode, 0, err.decode("utf-8", "replace"))
                    detector.assert_not_called()
                finally:
                    if process.returncode is None:
                        process.kill()
                        await process.wait()
            if echo:
                # PC が受信して音声認識に使える PCM と、車体内でスピーカーに渡した PCM を丸ごと照合。
                self.assertEqual(self.played[1], wav(monitored))
            expected = [greeting_wav(), wav(pcm(6000) + pcm(0) * 2 + pcm(-7000) * 22 + pcm(0) * 3)] if echo else []
            if interim:
                expected.append(wav(pcm(2800) * 4))
            if mode != "オウム返し":
                expected.append(wav(pcm(3100) * 4))
            self.assertEqual(list(map(len, self.played)), list(map(len, expected)))
            self.assertEqual(self.played, expected)
            self.assertEqual(motor_sound, mode == "AI自律" and not interim and not dialogue)
            self.assertTrue(any(draw and any(op[0] == "a" for op in draw)
                                for (draw,), _ in self.state.lcd.submit.call_args_list))
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
