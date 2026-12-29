"""標準ログの接続成功・失敗検索。異なる時計を同一試行と決めつけない。"""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import importlib.util
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

script = Path(__file__).resolve().parents[2] / "protocol" / "検証" / "接続ログ.py"
spec = importlib.util.spec_from_file_location("connection_log", script)
log = importlib.util.module_from_spec(spec)
spec.loader.exec_module(log)


def row(stamp, label, name="PC", **data):
    level = "WARNING" if "失敗箇所" in data else "INFO"
    return dict(時刻=stamp, レベル=level, 機器名=name, イベント=label, **data)


class ConnectionLog(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def write(self, name, rows):
        file = self.root / (name + ".jsonl")
        file.write_text("".join(json.dumps(r, ensure_ascii=False)+"\n" for r in rows), encoding="utf-8")
        return str(file)

    def run_query(self, *args, status=0):
        out = StringIO()
        with patch.object(sys, "argv", [str(script), *args]), redirect_stdout(out), redirect_stderr(out):
            self.assertEqual(log.main(), status)
        return out.getvalue()

    def test_latest_error_and_nearby_board_records_keep_timezones_separate(self):
        pc = self.write("pc", [
            row("2026-12-29T13:57:00.000+09:00", "接続開始", 通信="Wi-Fi"),
            row("2026-12-29T13:57:01.000+09:00", "探索失敗", 通信="Wi-Fi", 失敗箇所="SCAN"),
            row("2026-12-29T13:57:10.000+09:00", "接続開始", 通信="Wi-Fi"),
            row("2026-12-29T13:57:11.000+09:00", "Windows登録開始", 通信="Wi-Fi"),
            row("2026-12-29T13:57:15.000+09:00", "接続失敗", 通信="Wi-Fi", 失敗箇所="PAIR"),
            row("2026-12-29T13:57:16.000+09:00", "切断", 通信="BT"),
        ])
        car = self.write("car", [
            row(2.3, "日時不明", "Wi-Fi"),
            row("2026-12-29T04:57:00.000+00:00", "別の回", "Wi-Fi"),
            row("2026-12-29T04:57:12.000+00:00", "端末検出", "Wi-Fi"),
            row("2026-12-29T04:57:13.000+00:00", "BT識別要求", "BT"),
            row("2026-12-29T04:57:16.000+00:00", "WPS時間切れ", "Wi-Fi", 失敗箇所="WPS"),
        ])
        result = self.run_query(pc, "--失敗", "--対照", car, "--秒", "4")
        for word in ("Windows登録開始", "PAIR", "候補", "端末検出", "WPS時間切れ"):
            self.assertIn(word, result)
        for word in ("SCAN", "切断", "別の回", "BT識別要求", "日時不明"):
            self.assertNotIn(word, result)
        self.assertIn("SCAN", self.run_query(pc, "--失敗", "12/29 13:57"))
        self.assertNotIn("SCAN", self.run_query(pc, "--失敗"))
        self.run_query(pc, "--失敗", "2025-12-29T13:57", status=1)
        self.run_query(pc, "--接続", "12/29 13:57", status=1)

    def test_pc_ready_after_failed_registration_and_offline_retry(self):
        # 同じ車体チャンネルで失敗と成功が続いた場合。PC 側では今回の操作だけを抽出する。
        def wifi(time, label, **fields):
            return row("2026-12-29T18:" + time + "+09:00", label, 通信="Wi-Fi", **fields)

        pc = self.write("pc", [
            wifi("32:59", "接続失敗", 失敗箇所="PAIR", 通常WiFiチャンネル=11),
            wifi("33:45", "接続開始"),
            wifi("33:57", "車体検索"),
            wifi("34:11", "通常Wi-Fi確認", 通常WiFi="未接続"),
            row("2026-12-29T18:34:13+09:00", "他の通信", 通信="BT"),
            wifi("34:18", "登録照合済み"),
            wifi("34:25", "IP取得"),
            wifi("34:26", "TLS接続"),
            wifi("34:28", "制御接続", 段階="READY"),
            wifi("34:30", "切断", 段階="READY"),
        ])
        car = self.write("car", [
            row(1., "未同期", "Wi-Fi"),
            row("2026-12-29T09:34:13+00:00", "使用チャンネル", "Wi-Fi", チャンネル=11, 到達点="制御認証成功"),
            row("2026-12-29T09:34:26+00:00", "接続初期化", "車体", 通信="Wi-Fi"),
            row("2026-12-29T09:34:30+00:00", "BT識別要求", "BT"),
        ])
        result = self.run_query(pc, "--接続", "12/29 18:34", "--対照", car, "--秒", "120")
        for word in ("接続開始", "未接続", "IP取得", "TLS接続", "READY", "候補", "制御認証成功", "接続初期化"):
            self.assertIn(word, result)
        for word in ("接続失敗", "切断", "他の通信", "BT識別要求", "未同期"):
            self.assertNotIn(word, result)
        self.assertIn("通常WiFiチャンネル", self.run_query(pc, "--失敗"))
        self.assertIn("制御接続", self.run_query(car, "--接続", "12/29 09:34", "--対照", pc))
        self.run_query(pc, "--接続", "12/29 18:33", status=1)

    def test_ready_stage_alone_is_not_a_pc_success(self):
        def bt(label, stage="READY", **fields):
            return row("2026-12-29T18:35:01+09:00", label, 通信="BT", 段階=stage, **fields)

        pc = self.write("bt", [bt("切断"), bt("制御接続", "V4"), bt("制御接続", 失敗箇所="READY")])
        self.run_query(pc, "--接続", "12/29 18:35", status=1)
        pc = self.write("bt", [bt("接続開始", "BT"), bt("制御接続")])
        self.assertIn("制御接続", self.run_query(pc, "--接続", "12/29 18:35"))

    def test_boot_clock_still_works_when_offset_changed_or_not_yet_available(self):
        car = self.write("car", [
            row(1., "接続待機", "Wi-Fi"), row(2., "登録要求を受理", "Wi-Fi"),
            row(4., "交渉時間切れ", "Wi-Fi", 失敗箇所="PBC"),
            row("2026-12-29T01:20:02.000+01:00", "接続初期化", "車体", 起動秒=5.),
        ])
        output = self.run_query(car, "--失敗", "--対照", car)
        self.assertIn("登録要求を受理", output)
        self.assertIn("照合できる記録がありません", output)
        output = self.run_query(car, "--接続", "12/29 01:20", "--秒", "1")
        self.assertIn("交渉時間切れ", output)
        self.assertNotIn("登録要求を受理", output)
        self.assertIn("接続初期化", output)
