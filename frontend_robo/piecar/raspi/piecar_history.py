"""車体の親だけが記録する。受信フレーム、アドレス、認証情報、例外本文は渡さない。"""
from datetime import timedelta
import json
import logging
import math
import re
from pathlib import Path
import sys
from time import monotonic

_here = Path(__file__).resolve().parent
if _here.name == "raspi" and _here.parent.name == "piecar":
    sys.path.insert(0, str(_here.parents[1] / "protocol"))
from robo_log import FIELDS, LogReader, RecentLog, SessionClock, log_event

BT_EVENTS = Path("/run/aidiy-piecar/robo.jsonl")
WIFI_EVENTS = Path("/run/aidiy-piecar-wifi.jsonl")


class History:
    def __init__(self, path=None, clock=monotonic):
        self.clock = SessionClock(clock)
        self.logger = logging.Logger("aidiy.robo.piecar", logging.DEBUG)
        self.store = RecentLog(path, keep={
            "起動", "サービス再開", "ブート確認済み", "接続待機", "接続初期化", "中央指令完了",
            "部品ロード完了", "部品ロード失敗", "部品更新", "部品復旧", "更新確定", "更新照合失敗",
            "制御プログラム受信済み", "制御プログラム試用期限切れ", "機器初期化失敗", "切断",
        })
        self.clock.restore(self.store.events)
        self.logger.addHandler(self.store)
        self.status = {}
        self.radio = ()

    def reader(self, *, compact=False):
        return LogReader(lambda: self._snapshot(compact), page_bytes=480 if compact else 12000)

    def _snapshot(self, compact):
        # 取得時点のコピーだけを返す。追加項目は公開項目に限定し、アプリの自由記述を流さない。
        rows = [_public(json.loads(line)) for line in self.store.events]
        if not compact:
            samples = (json.loads(line) for line in tuple(self.store.recent)[-30:])
            rows.extend(_public(row) for row in samples if row["レベル"] == "DEBUG")
        rows = [row for row in rows if row]
        boot = next((r["起動秒"] for r in rows if r["イベント"] == "ブート確認済み"), None)
        current_boot = boot is not None and self.radio and abs(self.radio[0][0] - boot) <= 1
        for seconds, stage in self.radio[1:] if current_boot else ():
            if boot is None or seconds < boot - 1 or seconds > self.clock.clock() + 1:
                continue
            device, label, severity, channel = stage
            instant = seconds
            if self.clock.local is not None:
                instant = (self.clock.local + timedelta(seconds=seconds - self.clock.anchor)).isoformat(timespec="milliseconds")
            row = dict(時刻=instant, レベル=severity, 機器名=device, イベント=label, 起動秒=seconds)
            if channel is not None:
                row["チャンネル"] = channel
            rows.append(row)
        rows.sort(key=lambda item: item["起動秒"])
        if not compact:
            return rows
        # BLE では起動、最後の無線交渉、警告と直近の接続を先に確保する。
        def last(test, n):
            return [i for i, row in enumerate(rows) if test(row)][-n:]
        selected = set(last(lambda r: r["イベント"] in {"起動", "ブート確認済み"}, 2))
        selected.update(last(lambda r: r["レベル"] in {"WARNING", "ERROR", "CRITICAL"}, 5))
        selected.update(last(lambda r: r["機器名"] == "Wi-Fi", 7))
        selected.update(last(lambda r: "チャンネル" in r, 1))
        selected.update(last(lambda r: r["イベント"] not in {"状態更新", "測定集計"}, 9))
        selected.update(last(lambda r: r["イベント"] == "測定集計", 1))
        return [rows[i] for i in sorted(selected)]

    def event(self, device, event, *, level=logging.INFO, **fields):
        try:
            log_event(self.logger, level, device, event, clock=self.clock, **fields)
        except (TypeError, ValueError, OverflowError, OSError):
            pass

    def begin(self, transport, local_time=None):
        if local_time is not None:
            self.clock.synchronize(local_time)
            self.store.date_boot_entries(self.clock)
        self.status.clear()
        self.event("車体", "接続初期化", 通信=transport, 日時同期=local_time is not None)

    def module(self, device, state):
        failed = state == "rollback"
        self.event(device, "部品復旧" if failed else "部品更新", level=logging.WARNING if failed else logging.INFO)

    def observe(self, frame):
        states = frame["掲示板"]
        self.event("車体", "状態更新", level=logging.DEBUG, **frame)
        for device, present in (("前方距離計", states["前方距離計"]["距離"] is not None),
                                ("床面センサー", None not in states["床面センサー"]["ライン"])):
            if self.status.get(device) == present:
                continue
            before = self.status.get(device)
            self.status[device] = present
            self.event(device, ("測定開始" if before is None else "測定復帰") if present else "欠測",
                       level=logging.INFO if present else logging.WARNING, 更新番号=frame["更新番号"], **states[device])


_DEVICES = {"車体", "走行部", "車載カメラ", "床面センサー", "前方距離計", "液晶"}
_EVENTS = {
    "起動", "サービス再開", "ブート確認済み", "ブート確認失敗", "接続待機", "接続初期化", "中央指令完了",
    "部品ロード完了", "部品ロード失敗", "部品更新", "部品復旧", "更新確定", "更新照合失敗",
    "制御プログラム受信済み", "制御プログラム試用期限切れ", "機器初期化失敗", "切断", "無線グループ成立",
    "認証失敗", "初期化失敗", "BT待機失敗", "制御接続待ち期限切れ", "機器初期化", "角度を指定",
    "通信確認期限切れ", "BT開始応答待ち失敗", "測定開始", "測定復帰", "欠測", "測定集計", "走行開始", "減速", "停止", "状態更新",
}
_NUMBERS = {"角度", "距離", "経過時間", "左輪出力率", "右輪出力率", "更新番号", "正常", "立上りなし",
            "立下りなし", "幅異常", "エッジ不整合", "送信失敗"}


def _public(item):
    if (item["機器名"] not in _DEVICES or item["イベント"] not in _EVENTS
            or item["レベル"] not in ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL")):
        return None
    seconds = item.get("起動秒", item["時刻"])
    if type(seconds) not in (int, float) or not math.isfinite(seconds) or seconds < 0:
        return None
    row = {key: item[key] for key in FIELDS}
    row["起動秒"] = seconds
    # デバッグの掲示板も数値とフラグだけを選ぶ。メッセージ本文、例外、認証情報は含めない。
    board = item.get("掲示板", {})
    for source in [item, *(board.get(k, {}) for k in ("走行部", "前方距離計", "床面センサー"))]:
        for key, value in source.items():
            if key in _NUMBERS and (value is None or type(value) in (float, int) and math.isfinite(value)):
                row[key] = value
            if key in ("角度変更中", "近接", "時刻補正", "日時同期") and type(value) is bool:
                row[key] = value
            if key == "ライン" and isinstance(value, list) and len(value) == 5 and all(x in (0, 1, None) for x in value):
                row[key] = value
            if key == "通信" and value in ("Wi-Fi", "BT", "BT/Wi-Fi"):
                row[key] = value
            if key in ("アプリ", "制御") and isinstance(value, str) and re.fullmatch("[0-9a-f]{8}", value):
                row[key] = value
    return row


# ブート領域は利用者が編集できる。既知の段階以外は一切転送しない。
_RADIO = {
    "radio startup": "無線起動", "p2p listening": "接続待機", "pbc accepted": "登録要求を受理",
    "P2P-GROUP-STARTED": "グループ開始", "P2P-GROUP-REMOVED": "グループ解消",
    "P2P-INVITATION-RECEIVED": "再接続要求を受信", "station connected": "PC参加",
    "DHCPDISCOVER": "アドレス要求", "DHCPACK": "アドレス割当", "server ready": "制御待機",
    "control authenticated": "制御認証成功", "frame acknowledged": "映像確認", "control closed": "制御切断",
    "BT listening": "接続待機", "BT bonded": "ペアリング確認", "BT control authenticated": "制御認証成功",
    "BT parts ready": "機器準備完了", "runtime restarting": "制御プログラム再開",
    "runtime testing": "制御プログラム試用", "runtime confirmed": "制御プログラム確定",
}
_PROBLEMS = {
    "P2P-GO-NEG-FAILURE": "グループ交渉失敗", "P2P-GROUP-FORMATION-FAILURE": "グループ作成失敗",
    "WPS-FAIL": "WPS失敗", "pbc unavailable": "登録要求を受理できず", "unknown peer or method": "未登録の相手または方式",
    "station absent": "PC未参加", "GO address lost": "グループアドレス消失", "DHCPNAK": "アドレス要求を拒否",
    "DHCP address unavailable": "アドレス割当不可", "DHCP error": "DHCP異常", "token rejected": "制御認証失敗",
    "waiting for control expired": "制御待ち時間切れ", "BT registration rejected": "登録照合失敗",
    "runtime recovered": "制御プログラム復旧", "program rejected": "プログラム受入失敗",
}


def radio_events(path):
    """今回の起動確認後の段階だけを抽出。SD の読み取りは制御スレッド外で行う。"""
    try:
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 33000:
            return ()
        with path.open("rb") as stream:
            buf = stream.read(33000)
    except OSError:
        return ()
    rows = []
    for line in buf.splitlines():
        match = re.fullmatch(rb"([0-9]{1,9}\.[0-9]) ([A-Za-z0-9_. -]{1,90})", line)
        if not match:
            continue
        sec, stage = float(match[1]), match[2].decode("ascii")
        if stage == "boot motion stopped":
            rows = [(sec, ("車体", "起動確認終了", "INFO", None))]
            continue
        if not rows:
            continue
        channel = re.fullmatch(r"GO channel ([1-9][0-9]{0,2})", stage)
        label = _RADIO.get(stage) or _PROBLEMS.get(stage)
        if channel and int(channel[1]) <= 196:
            label = "使用チャンネル"
        if label:
            device = "BT" if stage.startswith("BT ") else "車体" if stage.startswith("runtime ") else "Wi-Fi"
            rows.append((sec, (device, label, "WARNING" if stage in _PROBLEMS else "INFO",
                               int(channel[1]) if channel else None)))
    return tuple(rows[:1] + rows[1:][-96:])
