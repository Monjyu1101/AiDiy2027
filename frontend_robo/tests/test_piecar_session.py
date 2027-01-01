"""共通の時計、ログ、部品間の状態受け渡し、BT の固定部品。無線と実物の GPIO を使わない。"""
from datetime import datetime
import json
import logging
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "protocol"), str(ROOT / "piecar/raspi")]
from robo_log import FIELDS, LEVELS, MAX_FILE, SessionClock, RecentLog, export_events, log_event
from robo_protocol import Fault, StateBoard
from piecar_control import Control, MockMotor, Reading
from piecar_devices import FixedDevices
from piecar_history import History
from piecar_monitor import monitor


class Logs(unittest.TestCase):
    def test_earlier_boot_rows_and_next_pc_with_different_timezone(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "events.jsonl"
            now = 5.
            history = History(path, clock=lambda: now)
            history.event("車体", "起動", 通信="Wi-Fi")
            self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["時刻"], 5.)
            # 専用 Wi-Fi SD では次の制御接続は別プロセスで処理する。
            now = 45.
            hello = datetime.fromisoformat("2026-12-25T18:15:00.000+09:00")
            stamp = dict(unixMs=int(hello.timestamp()*1000), offsetMinutes=540)
            history = History(path, clock=lambda: now)
            history.begin("Wi-Fi", stamp)
            now += 1.375
            history.event("車体", "切断")
            def rows():
                return [json.loads(row) for row in path.read_text(encoding="utf-8").splitlines()]
            original = rows()
            self.assertEqual([r["時刻"] for r in original], [
                "2026-12-25T18:14:20.000+09:00", "2026-12-25T18:15:00.000+09:00",
                "2026-12-25T18:15:01.375+09:00"])
            self.assertTrue(original[0]["時刻補正"])
            self.assertEqual(original[0]["起動秒"], 5.)
            self.assertNotIn("時刻補正", original[1])
            now += 100.
            history = History(path, clock=lambda: now)
            history.event("車体", "接続待機", 通信="Wi-Fi")
            waiting = rows()[-1]
            self.assertEqual(waiting["時刻"], "2026-12-25T18:16:41.375+09:00")
            self.assertEqual(waiting["起動秒"], now)
            now += 2.
            history = History(path, clock=lambda: now)
            history.begin("Wi-Fi", dict(unixMs=stamp["unixMs"]+120_000, offsetMinutes=-300))
            self.assertEqual(rows()[:3], original)
            self.assertEqual(rows()[-2], waiting)
            self.assertEqual(rows()[-1]["時刻"], "2026-12-25T04:17:00.000-05:00")
            stop = threading.Event()
            stop.set()
            output = Path(tmp) / "ROBO.LOG"
            with output.open("wb") as file:
                export_events(file.fileno(), path, stop)
            self.assertEqual(output.read_bytes(), path.read_bytes())
            self.assertEqual(self.lookup(output, "2026-12-25T18:15", 40), original[:2])
            self.assertEqual(self.lookup(output, "12/25 18:15", 40), original[:2])
            self.lookup(output, "2025-12-25T18:15", 40, code=1)
            self.lookup(output, "12/25 25:15", 40, code=2)
            self.assertEqual(self.lookup(output, "2026-12-25T18:15", 39), original[1:2])
            self.assertEqual(self.lookup(output, "2026-12-25T04:17", 2), rows()[-2:])

    def lookup(self, path, minute, seconds, code=0):
        result = subprocess.run([sys.executable, "-B", "-X", "utf8", str(ROOT / "protocol/検証/接続ログ.py"),
                                 str(path), "--接続", minute, "--秒", str(seconds)],
                                encoding="utf-8", capture_output=True, timeout=10)
        self.assertEqual(result.returncode, code, result.stderr)
        return [json.loads(line) for line in result.stdout.splitlines() if line.startswith("{")]

    def test_lookup_two_connections_same_minute_and_no_match(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "ROBO.LOG"
            now = 12.
            history = History(path, clock=lambda: now)
            history.event("車体", "認証失敗", level=logging.WARNING)
            history.begin("Wi-Fi", dict(unixMs=1798190100000, offsetMinutes=540))
            now += 3
            history.event("車体", "切断")
            now += 1
            history.begin("Wi-Fi", dict(unixMs=1798190104000, offsetMinutes=540))
            rows = self.lookup(path, "2026-12-25T18:15", 2)
            self.assertEqual([r["イベント"] for r in rows], ["認証失敗", "接続初期化", "切断", "接続初期化"])
            self.assertTrue(rows[0]["時刻補正"])
            self.lookup(path, "2026-12-25T18:14", 2, code=1)
            path.write_text("broken\n", encoding="utf-8")
            self.lookup(path, "2026-12-25T18:15", 2, code=2)

    def test_repeated_sensor_transitions_retain_session_and_release(self):
        history = History(clock=lambda: 18.)
        history.event("車体", "起動")
        history.begin("Wi-Fi", dict(unixMs=1798190100000, offsetMinutes=540))
        history.event("車体", "更新確定", アプリ="12345678")
        for n in range(300):
            history.event("前方距離計", "欠測" if n % 2 else "測定復帰", 番号=n)
        history.event("車体", "切断")
        rows = [json.loads(line) for line in history.store.events]
        self.assertEqual([entry["イベント"] for entry in rows[:3]], ["起動", "接続初期化", "更新確定"])
        self.assertEqual(rows[-2]["番号"], 299)
        self.assertEqual(rows[-1]["イベント"], "切断")
        self.assertEqual(len(rows), 128)
        self.assertLessEqual(len(b"".join(history.store.events)), MAX_FILE)

    def test_compact_bt_log_keeps_session_and_actual_channel_over_sensor_churn(self):
        now = 1.
        history = History(clock=lambda: now)
        history.event("車体", "起動")
        history.event("車体", "ブート確認済み")
        history.radio = ((1., ("車体", "起動確認終了", "INFO", None)),
                         (2., ("Wi-Fi", "使用チャンネル", "INFO", 6)),
                         (3., ("Wi-Fi", "参加後に TLS 未到達", "WARNING", None)),
                         (4., ("Wi-Fi", "次回の優先チャンネル", "INFO", 36)),
                         *((float(n), ("Wi-Fi", "巡回探索で接続待機", "INFO", None)) for n in range(5, 14)))
        now = 15.
        history.begin("BT", dict(unixMs=1798190100000, offsetMinutes=540))
        history.event("車体", "部品ロード完了", 通信="BT")
        for n in range(300):
            now += .2
            history.event("前方距離計", "欠測" if n % 2 else "測定復帰", level=logging.WARNING)
        reader = history.reader(compact=True)
        rows, page = [], 1
        while page:
            part = reader.read(page)
            self.assertLessEqual(len(json.dumps(part, ensure_ascii=False, separators=(",", ":")).encode()), 480)
            rows.extend(part["entries"])
            page = part["next"]
        self.assertEqual([(r["イベント"], r["チャンネル"]) for r in rows if "チャンネル" in r],
                         [("使用チャンネル", 6), ("参加後に TLS 未到達", 6), ("次回の優先チャンネル", 36)])
        self.assertTrue({"接続初期化", "部品ロード完了", "参加後に TLS 未到達"} <= {r["イベント"] for r in rows})
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "PieCar.jsonl"
            path.write_text("".join(json.dumps(row, ensure_ascii=False)+"\n" for row in rows), encoding="utf-8")
            trail = self.lookup(path, "12/25 18:15", 60)
            self.assertEqual(trail[-1]["イベント"], "接続初期化")
            self.assertEqual(trail[0]["イベント"], "起動")

    def test_bt_reports_ten_real_groups_and_progress_without_mixing_bt_or_next_channel(self):
        from piecar_history import radio_events
        now = 1.
        history = History(clock=lambda: now)
        history.event("車体", "ブート確認済み")
        lines = ["1.0 boot motion stopped"]
        for i, channel in enumerate((1, 36, 6, 6, 11, 11, 1, 1, 5, 40, 48)):
            stages = ["P2P-GROUP-STARTED", f"GO channel {channel}", "station waiting"]
            if i == 1:
                stages += ["station connected", "TLS connected", "control authenticated", "frame acknowledged"]
            elif i in range(2, 8):
                stages += ["station connected", "DHCPDISCOVER", "DHCPOFFER", "station left", "no TLS after join"]
            else:
                stages += ["P2P-GROUP-FORMATION-FAILURE"]
            stages += ["next channel 2", "P2P-GROUP-REMOVED", "DHCP error", "p2p scanning"]
            lines.extend(f"{i * 20 + j + 2}.0 {stage}" for j, stage in enumerate(stages))
        lines.extend(["222.0 BT control authenticated", "223.0 private value"])
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "PIECAR.LOG"
            path.write_text("\n".join(lines), encoding="utf-8")
            history.radio = radio_events(path)
        now = 224.
        history.begin("BT", dict(unixMs=1798190100000, offsetMinutes=540))
        reader = history.reader(compact=True)
        rows, page = [], 1
        while page:
            part = reader.read(page)
            self.assertLessEqual(len(json.dumps(part, ensure_ascii=False, separators=(",", ":")).encode()), 480)
            rows.extend(part["entries"])
            page = part["next"]
        attempts = [r for r in rows if r["イベント"] == "使用チャンネル"]
        self.assertEqual([r["チャンネル"] for r in attempts], [36, 6, 6, 11, 11, 1, 1, 5, 40, 48])
        self.assertEqual(attempts[0]["到達点"], "映像確認")
        self.assertNotIn("終了理由", attempts[0])
        self.assertEqual(attempts[4]["到達点"], "アドレス提示")
        self.assertEqual(attempts[4]["終了理由"], "参加後に TLS 未到達")
        self.assertEqual(attempts[-1]["到達点"], "PC参加待ち")
        self.assertEqual(attempts[-1]["終了理由"], "グループ作成失敗")
        self.assertTrue(any(r["イベント"] == "グループ解消後のDHCP異常" for r in rows))
        self.assertFalse(any(r["イベント"] == "PC参加待ち" and r["レベル"] == "WARNING" for r in rows))
        self.assertNotIn("private", str(rows))

    def test_fifty_reconnections_do_not_hide_the_radio_log_or_last_update_result(self):
        now = 1.
        history = History(clock=lambda: now)
        history.event("車体", "起動")
        history.event("車体", "ブート確認済み")
        history.radio = ((1., ("車体", "起動確認終了", "INFO", None)),
                         (2., ("Wi-Fi", "使用チャンネル", "INFO", 11)))
        now = 3.
        history.event("車体", "制御プログラム受信済み")
        history.event("車体", "制御プログラム試用期限切れ", level=logging.WARNING)
        for _ in range(50):
            now += 1.
            history.begin("BT")
            history.event("車体", "部品ロード完了", 通信="BT", 制御="1234abcd")
            history.event("車体", "切断")
            history.event("車体", "接続待機")
            for n in range(10):
                history.event("前方距離計", "欠測", level=logging.WARNING, 更新番号=n)
        rows = history._snapshot(compact=True)
        self.assertTrue({"起動", "ブート確認済み", "制御プログラム受信済み", "制御プログラム試用期限切れ"}
                        <= {r["イベント"] for r in rows})
        self.assertEqual([r["起動秒"] for r in rows if r["イベント"] == "接続初期化"], [52., 53.])
        self.assertEqual([r["チャンネル"] for r in rows if "チャンネル" in r], [11])
        self.assertEqual([r["制御"] for r in rows if "制御" in r], ["1234abcd"])
        self.assertLessEqual(len(history.store.events), 128)
        self.assertLessEqual(sum(map(len, history.store.events)), MAX_FILE)

    def test_broken_clock_values_do_not_block_a_fresh_session(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "events.jsonl"
            for when in ("bad", False, None, float("inf"), -1, 10**18):
                invalid = dict(時刻=when, レベル="INFO", 機器名="車体", イベント="起動")
                path.write_text(json.dumps(invalid) + "\n", encoding="utf-8")
                history = History(path, clock=lambda: 20.)
                history.begin("BT", dict(unixMs=1798190100000, offsetMinutes=540))
                self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["時刻"],
                                 "2026-12-25T18:15:00.000+09:00")

    def test_python_levels_json_and_reserved_keys_and_bounds(self):
        logger, store = logging.Logger("test", logging.DEBUG), RecentLog()
        logger.addHandler(store)
        for level in LEVELS:
            log_event(logger, level, "試験機", "状態", clock=lambda: 10.25,
                      追加情報={"メモ": "改行\nと日本語", "値": [None,1.5]})
            text = store.recent[-1]
            self.assertNotIn("\n", text)
            entry = json.loads(text)
            self.assertEqual(tuple(entry)[:4], FIELDS)
            self.assertEqual(entry["レベル"], logging.getLevelName(level))
            self.assertIn("日本語", text)
        self.assertEqual(len(store.events), 4)
        with self.assertRaises(ValueError):
            log_event(logger, logging.INFO, "試験機", "状態", 機器名="偽装")
        for value in (float("inf"), float("nan"), "あ"*1000):
            with self.assertRaises(ValueError):
                log_event(logger, logging.INFO, "試験機", "状態", 観測値=value)
        for i in range(300):
            log_event(logger, logging.INFO, "試験機", "更新", 番号=i, 内容="あ"*200)
        self.assertLessEqual(len(b"".join(store.events)), MAX_FILE)
        self.assertEqual(len(store.recent), 120)
        self.assertEqual(json.loads(store.events[-1])["番号"], 299)

    def test_invalid_time_and_time_adjustment_cannot_change_a_motor_lease(self):
        t = 4.
        now = lambda: t
        clock = SessionClock(now)
        for raw in (False, {"unixMs":True,"offsetMinutes":0}, {"unixMs":1000,"offsetMinutes":999},
                    {"unixMs":-1,"offsetMinutes":-5}, {"unixMs":0,"offsetMinutes":0,"x":1}):
            with self.assertRaises(ValueError):
                clock.synchronize(raw)
        self.assertEqual(clock(), 4.)
        control = Control(MockMotor(), clock=now)
        control.start_motion("F", pwm_percent=12, seconds=.2)
        deadline = control.until
        control.history.begin("BT", dict(unixMs=1_800_000_000_000, offsetMinutes=-210))
        self.assertEqual(control.until, deadline)
        t += .21
        self.assertEqual(control.monitor(), "操縦期限切れ")
        self.assertEqual(control.motor.motion, (0,0))
        self.assertEqual(json.loads(control.history.store.events[-1])["理由"], "操縦期限切れ")


class Board(unittest.TestCase):
    def test_atomic_copy_expiry_replacement_and_late_producers(self):
        now = 0.
        schema = {"type":"array","items":{"type":["integer","null"],"minimum":0,"maximum":1,"x-unit":"1"},
                  "minItems":2, "maxItems":2}
        board = StateBoard({"A":schema, "B":schema}, valid_ms=250, clock=lambda: now)
        first, second = board.begin(), board.begin()
        src = {"A":[1,0],"B":[None,1]}
        frame = board.publish(second, src)
        src["A"][0] = 0
        frame["掲示板"]["A"][0] = 0
        self.assertEqual(board.read()["掲示板"]["A"], [1,0])
        self.assertIsNone(board.publish(first, src))
        with self.assertRaises(Fault):
            board.publish(board.begin(), {"A":[1,0],"B":[12,1]})
        with self.assertRaises(ValueError):
            board.publish(board.begin(), {"A":[None,1]})
        self.assertEqual(board.read()["更新番号"], 2)
        pending = board.begin()
        now += .25
        self.assertIsNone(board.read())
        self.assertIsNone(board.publish(pending, src))
        pending = board.begin()
        board.clear()
        self.assertIsNone(board.publish(pending, src))

    def test_bt_uses_installed_parts_for_drive_telemetry_display_and_missing_values(self):
        now = 2.
        sample = Reading(18.5, "01010", 15)
        c = Control(MockMotor(), lambda: sample, lambda: now)
        c.devices = FixedDevices(c, "drive-v4")
        c.receive(b"?#")
        self.assertEqual(c.receive(b"V4#"), b"V4#")
        self.assertEqual(c.receive(b"STEP,F,25,25#"), b"OK#")
        self.assertEqual(c.receive(b"KEEP#"), b"XB#")
        self.assertEqual(c.receive(b"PING#"), b"S,18.50,01010,---#")
        # 前方近接時の上限は微速。液晶と掲示板はモーター補正前の速度を使う。
        self.assertEqual(c.devices.display(), monitor("S18.50,01010#", "F", 15, "drive-v4", "BT"))
        self.assertEqual(c.devices.board.read()["掲示板"]["車体"], {"通信": "BT"})
        drive = c.devices.board.read()["掲示板"]["操縦部"]
        self.assertEqual((drive["左輪出力率"], drive["右輪出力率"]), (15, 15))
        self.assertAlmostEqual(drive["左輪推力"], 25/100)
        self.assertIsNone(drive["車速"])
        sample = Reading()
        self.assertEqual(c.receive(b"PING#"), b"S,--,-----,---#")
        self.assertEqual(c.receive(b"STOP#"), b"OK#")
        self.assertEqual(c.devices.display(), monitor("S--,-----#", "stop", 0, "drive-v4", "BT"))
        self.assertEqual(c.motor.motion, (0,0))
