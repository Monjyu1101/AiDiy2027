"""Pi の起動と BLE の段階だけを残す。アドレス・受信データ・例外本文は保存しない。"""
from collections import deque
import os
from pathlib import Path
import re
import signal
import time


RUNTIME = Path("/run/aidiy-piecar/diagnostics.log")
HEADER = "AiDiy PieCar BT / Pi / seconds since boot\n"
LIMIT = 16384


class Diagnostics:
    def __init__(self, path=RUNTIME, clock=time.monotonic):
        self.path, self.clock = path, clock
        self.first = []
        self.tail = deque(maxlen=80)
        self.last = {}
        self.summary = {}
        # 同じ起動中にサービスが再開しても、最初のセンサー値と起動動作を残す。
        if path is not None:
            try:
                with path.open("rb") as stream:
                    old = stream.read(LIMIT).decode("ascii")
                if old.startswith(HEADER):
                    for row in old.splitlines()[1:]:
                        if re.fullmatch(r"[0-9.]+ [a-z_]+ [a-zA-Z0-9 ._=/+-]{1,96}", row):
                            self._remember(row)
            except (OSError, UnicodeError):
                pass

    def _remember(self, row):
        (self.first if len(self.first) < 18 else self.tail).append(row)
        _, topic, value = row.split(" ", 2)
        self.summary[topic] = value

    def __call__(self, topic, value):
        if not (re.fullmatch(r"[a-z_]{1,16}", topic)
                and re.fullmatch(r"[a-zA-Z0-9 ._=/+-]{1,96}", value)):
            return
        now = self.clock()
        if self.last.get(topic) == value:
            return
        self.last[topic] = value
        self._remember(f"{now:.2f} {topic} {value}")
        if self.path is not None:
            # /run は RAM。SD への同期書き込みは走行監視とは別のプロセスで行う。
            tmp = self.path.with_suffix(".new")
            try:
                tmp.write_bytes(self.report())
                tmp.replace(self.path)
            except OSError:
                pass  # 診断の失敗で停止処理を妨げない。

    def error(self, stage, exc):
        detail = type(exc).__name__
        if isinstance(exc, OSError) and isinstance(exc.errno, int):
            detail += f" errno={exc.errno}"
        elif isinstance(exc, ImportError) and re.fullmatch(r"[\w.]{1,40}", exc.name or "", re.ASCII):
            detail += " module=" + exc.name
        self("error", f"{stage} {detail}")

    def report(self):
        return (HEADER + "".join(row + "\n" for row in (*self.first, *self.tail))).encode("ascii")

    def snapshot(self):
        # GATT の 1 属性で読み取れるサイズに制限する。起動時の判定を優先する。
        result = "PIECAR-LOG/1\n"
        for key in ("mode", "hardware", "sensors", "startup", "error", "bluetooth", "link",
                    "pairing", "peer", "notify", "rx", "sonar", "protocol", "service"):
            if key in self.summary:
                row = f"{key} {self.summary[key]}\n"
                if len(result) + len(row) <= 480:
                    result += row
        return result.encode("ascii")


def export_latest(fd, previous, source=RUNTIME):
    """systemd が開いた bootfs の PIECAR.LOG だけを更新する。"""
    try:
        with source.open("rb") as stream:
            data = stream.read(LIMIT + 1)
    except OSError:
        return previous
    if data == previous or len(data) > LIMIT or not data.startswith(HEADER.encode("ascii")):
        return previous
    os.lseek(fd, 0, os.SEEK_SET)
    view = memoryview(data)
    while view:
        written = os.write(fd, view)
        if not written:
            raise OSError("PIECAR.LOG write failed")
        view = view[written:]
    os.ftruncate(fd, len(data))
    os.fsync(fd)
    return data


def export_loop():
    stopping = False

    def finish(*_):
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, finish)
    previous = None
    while not stopping:
        previous = export_latest(1, previous)
        time.sleep(1)
    export_latest(1, previous)


if __name__ == "__main__":
    export_loop()
