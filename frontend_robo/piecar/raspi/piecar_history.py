"""両版の親だけが記録する。受信フレーム、アドレス、認証情報、例外本文は渡さない。"""
import logging
from pathlib import Path
import sys
from time import monotonic

_here = Path(__file__).resolve().parent
if _here.name == "raspi" and _here.parent.name == "piecar":
    sys.path.insert(0, str(_here.parents[1] / "protocol"))
from robo_log import RecentLog, SessionClock, log_event

BT_EVENTS = Path("/run/aidiy-piecar/robo.jsonl")
WIFI_EVENTS = Path("/run/aidiy-piecar-wifi.jsonl")


class History:
    def __init__(self, path=None, clock=monotonic):
        self.clock = SessionClock(clock)
        self.logger = logging.Logger("aidiy.robo.piecar", logging.DEBUG)
        self.store = RecentLog(path)
        self.clock.restore(self.store.events)
        self.logger.addHandler(self.store)
        self.status = {}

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
