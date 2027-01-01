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
BT_REGISTRATION_SECONDS = 35


class History:
    def __init__(self, path=None, clock=monotonic):
        self.clock = SessionClock(clock)
        self.logger = logging.Logger("aidiy.robo.piecar", logging.DEBUG)
        self.store = RecentLog(path, keep={
            "起動", "サービス再開", "ブート確認済み", "接続待機", "接続初期化", "中央指令完了",
            "部品ロード完了", "部品ロード失敗", "部品更新", "部品除去", "部品復旧", "更新確定", "更新確定失敗", "更新照合失敗",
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
        group = None
        traces = {}
        for seconds, stage in self.radio[1:] if current_boot else ():
            if boot is None or seconds < boot - 1 or seconds > self.clock.clock() + 1:
                continue
            device, label, severity, channel, *ranking = stage
            instant = seconds
            if self.clock.local is not None:
                instant = (self.clock.local + timedelta(seconds=seconds - self.clock.anchor)).isoformat(timespec="milliseconds")
            row = dict(時刻=instant, レベル=severity, 機器名=device, イベント=label, 起動秒=seconds)
            if self.clock.local is not None and seconds < self.clock.anchor:
                row["時刻補正"] = True
            if channel is not None:
                row["チャンネル"] = channel
            if ranking:
                row["第一希望"], rank = ranking
                row["候補順位"] = rank or "候補外"
            annotate_connection(row, traces)
            if device == "Wi-Fi":
                # 実際の GO ごとに到達した最終段階を残す。BT の認証や次回候補を混ぜない。
                if label == "使用チャンネル":
                    group = row
                elif label in {"グループ開始", "巡回探索で接続待機", "接続待機", "再接続要求を受信", "登録要求を受理"}:
                    group = None
                elif group is not None:
                    # WPS 中にもパケットは増えるため、無線ポートの許可は通信量とは別に残す。
                    if label == "無線ポート許可":
                        group["無線ポート"] = "許可"
                    elif label == "無線ポート未許可" and "無線ポート" not in group:
                        group["無線ポート"] = "未許可"
                    if _PROGRESS.get(label, 0) > _PROGRESS.get(group.get("到達点"), 0):
                        group["到達点"] = label
                    # 測定は同じ GO の初回のチャンネル観測が起点。日時補正やログ取得時刻を使わない。
                    elapsed = round(max(0, seconds - group["起動秒"]), 1)
                    if label in ("端末検出", "制御認証成功"):
                        group.setdefault("検出秒" if label == "端末検出" else "認証秒", elapsed)
                    if "失敗箇所" in row:
                        group.setdefault("終了理由", label)
                        group.setdefault("失敗秒", elapsed)
            rows.append(row)
        rows.sort(key=lambda item: item["起動秒"])
        if not compact:
            return rows
        # BLE では起動、最後の無線交渉、警告と直近の接続を先に確保する。
        def last(test, n):
            return [i for i, row in enumerate(rows) if test(row)][-n:]
        selected = set(last(lambda r: r["イベント"] in {"起動", "ブート確認済み"}, 2))
        # 欠測・復帰が連続しても、直近の制御開始を日時で検索できるようにする。
        selected.update(last(lambda r: r["イベント"] == "接続初期化", 2))
        selected.update(last(lambda r: r["イベント"] in ("接続画面表示", "車体画面表示"), 6))
        selected.update(last(lambda r: r["イベント"] == "部品ロード完了", 1))
        selected.update(last(lambda r: r["イベント"] == "制御プログラム受信済み", 1))
        selected.update(last(lambda r: r["イベント"] in {
            "更新確定", "更新確定失敗", "制御プログラム試用期限切れ", "制御プログラム復旧", "更新照合失敗"}, 1))
        selected.update(last(lambda r: r["レベル"] in {"WARNING", "ERROR", "CRITICAL"}, 5))
        selected.update(last(lambda r: r["機器名"] == "Wi-Fi", 7))
        # 次回の優先候補と、実際にグループを作成したチャンネルは区別する。
        selected.update(last(lambda r: r["イベント"] == "使用チャンネル", 10))
        selected.update(last(lambda r: r["イベント"] == "次回の優先チャンネル", 1))
        for transport in ("Wi-Fi", "BT"):
            selected.update(last(lambda r: r["機器名"] == transport and "失敗箇所" in r, 3))
            selected.update(last(lambda r: r["機器名"] == transport and "失敗箇所" in r and "先行失敗" not in r, 1))
        selected.update(last(lambda r: r["イベント"] not in {"状態更新", "測定集計"}, 9))
        # 首振りで測定が切り替わっても、各方向の指令・停止と正面復帰を追えるようにする。
        selected.update(last(lambda r: r["イベント"] in {"操縦開始", "操縦指令のみ", "停止", "操縦連動"}, 16))
        selected.update(last(lambda r: r["イベント"] in {"タイヤオン", "タイヤオフ"}, 2))
        selected.update(last(lambda r: r["イベント"] == "測定集計", 1))
        # 小容量の BT でも端子と直近の発話・再生は、センサーの連続更新に押し出されないようにする。
        for device in ("マイク", "スピーカー"):
            selected.update(last(lambda r: r["機器名"] == device and r["イベント"] in {"USB未接続", "USB機器確認"}, 1))
        selected.update(last(lambda r: r["イベント"] == "入力集計", 1))
        selected.update(last(lambda r: r["イベント"] == "入力開始", 1))
        selected.update(last(lambda r: r["イベント"] in {"発話検出", "発話終了", "再生音除外", "音声取得失敗"}, 3))
        selected.update(last(lambda r: r["イベント"] == "短音除外", 1))
        selected.update(last(lambda r: r["イベント"] == "音声割込", 1))
        selected.update(last(lambda r: r["イベント"] in {"試験音量確認", "試験再生完了"}, 2))
        selected.update(last(lambda r: r["イベント"] in {"起動音量確認", "起動音量未確認"}, 1))
        for name in ("起動しました", "接続しました", "切断しました"):
            selected.update(last(lambda r: r.get("音源") == name, 1))
        selected.update(last(lambda r: r["イベント"] in {"挨拶再生完了", "オウム返し再生完了", "受信音声再生完了", "音声再生失敗", "再生中断"}, 2))
        return [rows[i] for i in sorted(selected)]

    def event(self, device, event, *, level=logging.INFO, **fields):
        try:
            log_event(self.logger, level, device, event, clock=self.clock, **fields)
        except (TypeError, ValueError, OverflowError, OSError):
            pass

    def displayed(self, transport, connecting):
        if transport in ("BT", "Wi-Fi") and type(connecting) is bool:
            self.event("液晶", "接続画面表示" if connecting else "車体画面表示", 通信=transport)

    def begin(self, transport, local_time=None):
        if local_time is not None:
            self.clock.synchronize(local_time)
            self.store.date_boot_entries(self.clock)
        self.status.clear()
        self.event("車体", "接続初期化", 通信=transport, 日時同期=local_time is not None)

    def module(self, device, state):
        failed = state == "rollback"
        event = {"rollback": "部品復旧", "removed": "部品除去"}.get(state, "部品更新")
        self.event(device, event, level=logging.WARNING if failed else logging.INFO)

    def observe(self, frame, suspended=()):
        states = frame["掲示板"]
        # 音声グラフは表示専用。デバッグ時も周波数ごとの値を保存しない。
        logged = {k: v for k, v in states.items() if k not in ("マイク", "スピーカー")}
        self.event("車体", "状態更新", level=logging.DEBUG, **{**frame, "掲示板": logged})
        for device, present in (("前方距離計", states["前方距離計"]["距離"] is not None),
                                ("床面センサー", None not in states["床面センサー"]["ライン"])):
            if device == "前方距離計" and states[device]["角度変更中"]:
                # 角度変更に伴う意図的な測距休止を故障として記録しない。
                continue
            if device in suspended:
                self.status.pop(device, None)  # 意図した休止をセンサー異常として記録しない。
                continue
            if self.status.get(device) == present:
                continue
            before = self.status.get(device)
            self.status[device] = present
            self.event(device, ("測定開始" if before is None else "測定復帰") if present else "欠測",
                       level=logging.INFO if present else logging.WARNING, 更新番号=frame["更新番号"], **states[device])


_DEVICES = {"車体", "操縦部", "車載カメラ", "床面センサー", "前方距離計", "液晶", "自律操縦", "マイク", "スピーカー"}
_EVENTS = {
    "USB機器確認", "USB未接続", "入力開始", "入力集計", "入力設定変更", "発話検出", "発話終了", "短音除外", "再生音除外",
    "再生要求", "受信音声再生完了", "再生中断", "試験音量確認", "試験再生完了",
    "起動音量確認", "起動音量未確認", "基本音声完了", "基本音声省略",
    "オウム返し切替", "挨拶再生完了", "オウム返し再生完了", "音声取得失敗", "音声再生失敗", "駆動中の入力停止", "入力再開",
    "起動", "サービス再開", "ブート確認済み", "ブート確認失敗", "接続待機", "接続初期化", "中央指令完了",
    "部品ロード完了", "部品ロード失敗", "部品更新", "部品除去", "部品復旧", "更新確定", "更新確定失敗", "更新照合失敗",
    "制御プログラム受信済み", "制御プログラム試用期限切れ", "機器初期化失敗", "切断", "無線グループ成立",
    "休止", "稼働開始", "接続画面表示", "車体画面表示", "接続表示失敗", "認証失敗", "初期化失敗", "BT待機失敗", "制御接続待ち期限切れ", "機器初期化", "角度を指定",
    "顔追跡切替", "通信確認期限切れ", "BT開始応答待ち失敗", "測定開始", "測定復帰", "欠測", "測定集計", "操縦開始", "操縦連動", "減速", "停止", "状態更新",
    "タイヤオン", "タイヤオフ", "操縦指令のみ", "音声割込",
}
_NUMBERS = {"角度", "距離", "経過時間", "左輪出力率", "右輪出力率", "操縦秒数", "更新番号", "正常", "立上りなし",
            "立下りなし", "幅異常", "エッジ不整合", "送信失敗", "確定処理ms"}
_AUDIO_NUMBERS = {"カード番号", "PCM番号", "最小音量％", "最大音量％", "設定音量％", "ミュート数", "周波数Hz", "しきい値",
                  "継続ms", "入力ピーク", "抑制後ピーク", "環境音", "判定値", "検出ms", "再生除外ms", "区間ms", "発話番号",
                  "要求番号", "音声ms", "出力ピーク", "再生中入力ピーク", "実行ms", "終了コード", "再生ゲイン％", "飽和ms",
                  "回り込み遅延ms", "語間補正ms", "連続照合補正ms", "要求後ms", "再生開始後ms",
                  "補正量", "飽和サンプル数", "ゲイン判定ms"}
_AUDIO_FLAGS = {"ミキサー取得", "全ミュート", "再生除外", "返送対象"}
_AUDIO_LABELS = {"音源": ("挨拶", "オウム返し", "受信WAV", "試験音声", "起動しました", "接続しました", "切断しました"), "製品名": ("Q5+",),
                 "理由": ("ALSA終了", "実行ファイルなし", "時間切れ", "入力途絶", "WAV不正", "機器または入出力")}


def _public(item):
    if (item["機器名"] not in _DEVICES or item["イベント"] not in _EVENTS
            or item["レベル"] not in ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL")):
        return None
    seconds = item.get("起動秒", item["時刻"])
    if type(seconds) not in (int, float) or not math.isfinite(seconds) or seconds < 0:
        return None
    row = {key: item[key] for key in FIELDS}
    row["起動秒"] = seconds
    if row["機器名"] in ("マイク", "スピーカー"):
        for key, value in item.items():
            if key == "USB識別子" and isinstance(value, str) and re.fullmatch(r"[0-9a-f]{4}:[0-9a-f]{4}", value):
                row[key] = value
            if key in _AUDIO_NUMBERS and (value is None or type(value) is int and -2**32 < value <= 2**32):
                row[key] = value
            if key in _AUDIO_FLAGS and type(value) is bool:
                row[key] = value
            if key in _AUDIO_LABELS and value in _AUDIO_LABELS[key]:
                row[key] = value
    # デバッグの掲示板も数値とフラグだけを選ぶ。メッセージ本文、例外、認証情報は含めない。
    board = item.get("掲示板", {})
    for source in [item, *(board.get(k, {}) for k in ("操縦部", "前方距離計", "床面センサー"))]:
        for key, value in source.items():
            if key in _NUMBERS and (value is None or type(value) in (float, int) and math.isfinite(value)):
                row[key] = value
            if key in ("角度変更中", "近接", "時刻補正", "日時同期", "有効") and type(value) is bool:
                row[key] = value
            if key == "ライン" and isinstance(value, list) and len(value) == 5 and all(x in (0, 1, None) for x in value):
                row[key] = value
            if key == "通信" and value in ("Wi-Fi", "BT", "BT/Wi-Fi"):
                row[key] = value
            if key in ("アプリ", "制御") and isinstance(value, str) and re.fullmatch("[0-9a-f]{8}", value):
                row[key] = value
    return row


_PROGRESS = {label: i for i, label in enumerate((
    "PC参加待ち", "端末検出", "車体が受信", "無線ポート未許可", "WPS成功", "無線ポート許可", "グループ形成成功",
    "アドレス要求", "アドレス提示", "アドレス選択",
    "アドレス割当", "TLS 接続", "制御認証成功", "映像確認"), 1)}

# ブート領域は利用者が編集できる。既知の段階以外は一切転送しない。
_RADIO = {
    "BT challenge": "BT識別要求", "BT version wait": "BT規約応答待ち",
    "sonar sweep": "距離計初期化", "sonar centered": "距離計中央",
    "BT sonar sweep": "BT距離計初期化", "BT sonar centered": "BT距離計中央",
    "IP preparing": "IP準備", "runtime checking": "更新確認", "program loading": "機器準備",
    "BT loading": "BT機器準備", "group ready": "グループ準備完了", "GO detected without event": "無線機器でグループ検出",
    "radio startup": "無線起動", "p2p listening": "接続待機", "pbc accepted": "登録要求を受理",
    "p2p scanning": "巡回探索で接続待機", "passive discovery": "通常待ち受けに復帰",
    "discovery retry deferred": "次の探索枠まで巡回開始を保留",
    "P2P-GROUP-STARTED": "グループ開始", "P2P-GROUP-REMOVED": "グループ解消",
    "P2P-INVITATION-RECEIVED": "再接続要求を受信", "station connected": "端末検出",
    "station pending": "無線ポート未許可", "station authorized": "無線ポート許可",
    "P2P-GO-NEG-SUCCESS": "グループ交渉成功", "P2P-GROUP-FORMATION-SUCCESS": "グループ形成成功",
    "WPS-SUCCESS": "WPS成功", "GO start confirmed": "グループ開始通知を確認",
    "listen after formation": "形成失敗後の受信待機",
    "station waiting": "PC参加待ち", "station left": "PC離脱",
    "DHCPOFFER": "アドレス提示", "DHCPREQUEST": "アドレス選択",
    "DHCP only": "DHCP で割り当て", "P2P IP pool ready": "P2P と DHCP を併用",
    "station TX active": "車体から送信", "station RX active": "車体が受信", "TLS connected": "TLS 接続",
    "DHCPDISCOVER": "アドレス要求", "DHCPACK": "アドレス割当", "server starting": "制御待機準備", "server ready": "制御待機",
    "control authenticated": "制御認証成功", "frame acknowledged": "映像確認", "control closed": "制御切断",
    "BT listening": "接続待機", "BT bonded": "ペアリング確認", "BT control authenticated": "制御認証成功",
    "BT parts ready": "機器準備完了", "runtime restarting": "制御プログラム再開",
    "runtime testing": "制御プログラム試用", "runtime confirmed": "制御プログラム確定",
}
_PROBLEMS = {
    "discovery unavailable": "巡回探索と受信待機の開始失敗",
    "negotiation expired": "交渉時間切れ", "GO vanished": "IP準備前にグループ解消",
    "formation expired": "交渉成功後のグループ未検出", "no common channel": "共通チャンネルなし",
    "IP group lost": "IP準備中にグループ解消", "IP setup timeout": "IP準備時間切れ", "IP setup failed": "IP準備失敗",
    "control hello invalid": "制御開始要求不正", "control hello timeout": "制御開始時間切れ",
    "protocol rejected": "規約不一致", "control busy": "制御権使用中",
    "runtime rejected": "更新照合失敗", "program timeout": "機器準備時間切れ",
    "sonar failed": "距離計初期化失敗", "BT sonar failed": "BT距離計初期化失敗",
    "BT registration timeout": "BT登録時間切れ", "BT version timeout": "BT規約応答時間切れ",
    "BT control busy": "BT制御権使用中", "BT load failed": "BT機器準備失敗", "BT load timeout": "BT機器準備時間切れ",
    "GO interface missing": "グループの無線機器を確認できず",
    "channel preference unavailable": "優先チャンネルを変更できず",
    "unknown peer": "未登録の無線アダプター", "unsupported pairing method": "登録方式の不一致",
    "unexpected pairing event": "登録通知の形式不一致",
    "P2P-GO-NEG-FAILURE": "グループ交渉失敗", "P2P-GROUP-FORMATION-FAILURE": "グループ作成失敗",
    "WPS-FAIL": "WPS失敗", "pbc unavailable": "登録要求を受理できず", "unknown peer or method": "未登録の相手または方式",
    "station absent": "PC未参加", "GO address lost": "グループアドレス消失", "DHCPNAK": "アドレス要求を拒否",
    "DHCP address unavailable": "アドレス割当不可", "DHCP error": "DHCP異常", "token rejected": "制御認証失敗",
    "formation failed after station": "端末検出後にグループ作成失敗",
    "WPS-TIMEOUT": "WPS時間切れ", "station never authorized": "無線ポート許可を確認できず",
    "station left before TLS": "通信開始前に PC 離脱", "no TLS after join": "参加後に TLS 未到達",
    "waiting for control expired": "制御待ち時間切れ", "BT registration rejected": "登録照合失敗",
    "runtime recovered": "制御プログラム復旧", "program rejected": "プログラム受入失敗",
}


# 無線・制御・機器の既存イベントを同じ短い識別子で液晶とログへ渡す。
# 番号は表示上の位置。完了件数や操作権を表さない。
CONNECTION_STEPS = {
    "BT": (1, "登録確認"), "PBC": (1, "登録確認"),
    "GO": (2, "無線接続"), "WPS": (2, "無線認証"),
    "IP": (3, "通信準備"), "DHCP": (3, "通信準備"),
    "TLS": (4, "通信待機"), "AUTH": (4, "制御認証"),
    "SYNC": (5, "更新確認"), "SONAR": (5, "機器準備"), "LOAD": (5, "機器準備"),
    "V4": (5, "通信確認"),
}
_STEP_EVENTS = {
    "BT": ("BT challenge", "BT registration rejected", "BT registration timeout"),
    "PBC": ("pbc accepted", "pbc unavailable", "unknown peer", "unsupported pairing method",
            "unexpected pairing event", "negotiation expired"),
    "GO": ("P2P-GROUP-STARTED", "group ready", "GO detected without event", "P2P-INVITATION-RECEIVED", "P2P-GO-NEG-SUCCESS", "P2P-GO-NEG-FAILURE",
           "station waiting", "GO interface missing", "GO vanished", "P2P-GROUP-FORMATION-FAILURE",
           "formation failed after station", "station absent", "formation expired", "no common channel"),
    "WPS": ("station connected", "station pending", "station authorized", "station never authorized",
            "WPS-SUCCESS", "WPS-FAIL", "WPS-TIMEOUT"),
    "IP": ("IP preparing", "IP group lost", "GO address lost", "IP setup timeout", "IP setup failed"),
    "DHCP": ("DHCPDISCOVER", "DHCPOFFER", "DHCPREQUEST", "DHCPACK", "DHCPNAK",
             "DHCP address unavailable", "DHCP error"),
    "TLS": ("server starting", "server ready", "TLS connected", "station left before TLS",
            "no TLS after join", "waiting for control expired"),
    "AUTH": ("token rejected", "protocol rejected", "control busy", "control hello timeout",
             "control hello invalid", "control authenticated", "BT control authenticated", "BT control busy"),
    "SYNC": ("runtime checking", "runtime rejected", "runtime restarting"),
    "SONAR": ("sonar sweep", "sonar centered", "sonar failed", "BT sonar sweep", "BT sonar centered", "BT sonar failed"),
    "LOAD": ("BT loading", "program loading", "program rejected", "program timeout", "BT load failed", "BT load timeout"),
    "V4": ("BT version wait", "BT version timeout", "BT parts ready"),
}
_EVENT_CODE = {event: code for code, events in _STEP_EVENTS.items() for event in events}
_LABEL_CODE = {(_RADIO.get(event) or _PROBLEMS[event]): code for event, code in _EVENT_CODE.items()}


def connection_stage(stage):
    """画面に出すのは定型の段階と成否のみ。生の受信行や例外を渡さない。"""
    code = _EVENT_CODE.get(stage)
    return (code, stage in _PROBLEMS) if code else None


def annotate_connection(row, traces):
    device, label, sec = row["機器名"], row["イベント"], row["起動秒"]
    if device not in ("BT", "Wi-Fi"):
        return
    if label in ("接続待機", "巡回探索で接続待機", "制御切断"):
        traces.pop(device, None)
        return
    code = _LABEL_CODE.get(label)
    if not code and label != "使用チャンネル":
        return
    trace = traces.get(device)
    if (not trace or label in ("再接続要求を受信", "BT識別要求")
            or label in ("登録要求を受理", "グループ開始") and trace.get("first")
            or label == "使用チャンネル" and "channel" in trace):
        trace = traces[device] = {"start": sec, "last": None}
    if label == "使用チャンネル":
        trace["channel"] = row["チャンネル"]
    elif row["レベル"] == "WARNING":
        row["失敗箇所"] = code
        if trace["last"]:
            row["直前確認"] = trace["last"]
            row["経過秒"] = round(max(0, sec - trace["start"]), 1)
        if "channel" in trace:
            row["チャンネル"] = trace["channel"]
        if "first" in trace:
            row["先行失敗"] = trace["first"]
        else:
            trace["first"] = code
        return
    else:
        row["段階"] = code
    # 車体の IP や待受準備は PC が無線認証に成功する前にも終わる。
    # ローカル準備で相手の到達点を上書きしない。
    if label not in ("IP準備", "制御待機準備", "制御待機", "グループ準備完了", "無線機器でグループ検出") or not trace["last"]:
        trace["last"] = label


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
    removed = False
    for line in buf.splitlines():
        match = re.fullmatch(rb"([0-9]{1,9}\.[0-9]) ([A-Za-z0-9_. -]{1,90})", line)
        if not match:
            continue
        sec, stage = float(match[1]), match[2].decode("ascii")
        if stage in {"boot motion stopped", "P2P-GROUP-STARTED", "group ready"}:
            removed = False
        elif stage == "P2P-GROUP-REMOVED":
            removed = True
        if stage == "boot motion stopped":
            rows = [(sec, ("車体", "起動確認終了", "INFO", None))]
            continue
        if not rows:
            continue
        # 希望順と実測は同じ行で対応付ける。別試行の「次回の優先チャンネル」は使わない。
        ranking = ()
        measured = re.fullmatch(r"(GO channel ([1-9][0-9]{0,2})) pref ([1-9]|1[01]|36|40|44|48) rank ([0-9]|1[0-5])", stage)
        if measured:
            first, rank = int(measured[3]), int(measured[4])
            if (rank == 1) != (first == int(measured[2])):
                continue
            ranking = (first, rank)
            stage = measured[1]
        channel = re.fullmatch(r"(?:GO|next|trial) channel ([1-9][0-9]{0,2})", stage)
        label = _RADIO.get(stage) or _PROBLEMS.get(stage)
        if removed and stage == "DHCP error":
            label = "グループ解消後のDHCP異常"
        if channel and int(channel[1]) <= 196:
            label = "使用チャンネル" if stage.startswith("GO ") else "次回の優先チャンネル"
        if label:
            device = ("BT" if stage.startswith("BT ") else
                      "車体" if stage.startswith("runtime ") and stage not in _EVENT_CODE else "Wi-Fi")
            rows.append((sec, (device, label, "WARNING" if stage in _PROBLEMS else "INFO",
                               int(channel[1]) if channel else None, *ranking)))
    # 制御スレッドで受け取った通知と無線側の通知は SD 書き込み時刻ではなく観測時刻で並べる。
    return tuple(rows[:1] + sorted(rows[1:], key=lambda item: item[0])[-160:])
