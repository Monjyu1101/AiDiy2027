"""AiDiy Robo の親プロセス用 JSON Lines ログ。機器にログ出力先は渡さない。"""
from collections import deque
from datetime import datetime, timedelta, timezone
import json
import logging
import math
import os
from pathlib import Path
import signal
from threading import Event
from time import monotonic

FIELDS = ("時刻", "レベル", "機器名", "イベント")
LEVELS = (logging.DEBUG, logging.INFO, logging.WARNING, logging.ERROR, logging.CRITICAL)
MAX_ENTRY = 2048
MAX_FILE = 65536


class SessionClock:
    """認証した操作 PC の日時を基準にする。OS 時計と制御期限には一切触れない。"""

    def __init__(self, clock=monotonic):
        self.clock = clock
        self.local = None

    def synchronize(self, value):
        if not isinstance(value, dict) or value.keys() != {"unixMs", "offsetMinutes"}:
            raise ValueError("invalid local time")
        milliseconds, minutes = value["unixMs"], value["offsetMinutes"]
        if (type(milliseconds) is not int or not 0 <= milliseconds < 10**13
                or type(minutes) is not int or not -720 <= minutes <= 840):
            raise ValueError("invalid clock value")
        zone = timezone(timedelta(minutes=minutes))
        epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)
        self.local = (epoch + timedelta(milliseconds=milliseconds)).astimezone(zone)
        self.anchor = self.clock()

    def restore(self, records):
        """同じ起動の /run に残る直近の時刻を、次の待機プロセスでも使う。"""
        for line in reversed(records):
            row = json.loads(line)
            if isinstance(row["時刻"], str) and "起動秒" in row and row["起動秒"] <= self.clock():
                self.local = datetime.fromisoformat(row["時刻"])
                self.anchor = row["起動秒"]
                break

    def sample(self):
        now = self.clock()
        return (now if self.local is None else self.local + timedelta(seconds=now - self.anchor)), now

    def __call__(self):
        return self.sample()[0]


def log_event(logger, level, device, event, *, clock=monotonic, **fields):
    """標準の Python Logger に 1 件の JSON を渡す。接続までは起動からの秒数。"""
    if level not in LEVELS or any(k in fields for k in FIELDS):
        raise ValueError("invalid log fields")
    if not all(isinstance(v, str) and v.strip() == v and 1 <= len(v) <= 64 and v.isprintable()
               for v in (device, event, *fields)):
        raise ValueError("invalid log label")
    if not logger.isEnabledFor(level):
        return
    if isinstance(clock, SessionClock):
        now, seconds = clock.sample()
        if isinstance(now, datetime):
            fields["起動秒"] = round(seconds, 3)
    else:
        now = clock()
    timestamp = now.isoformat(timespec="milliseconds") if isinstance(now, datetime) else round(now, 3)
    record = {"時刻": timestamp, "レベル": logging.getLevelName(level),
              "機器名": device, "イベント": event, **fields}
    text = json.dumps(record, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    if len(text.encode("utf-8")) > MAX_ENTRY:
        raise ValueError("oversized log entry")
    logger.log(level, text)


class RecentLog(logging.Handler):
    """DEBUG を含む直近分はメモリ、INFO 以上の変化だけを /run に記録する。"""

    def __init__(self, path=None, *, keep=()):
        super().__init__()
        self.path = path
        self.keep = frozenset(keep)
        self.recent = deque(maxlen=120)
        self.events = deque(maxlen=128)
        if path is not None:
            try:
                data = read_events(path)
                if data:
                    self.events.extend(data.splitlines(keepends=True))
            except OSError:
                pass

    def date_boot_entries(self, clock):
        """同じ /run の起動秒だけを初回同期時に変換。別 PC の日付付き行には触れない。"""
        def date_line(text):
            item = json.loads(text)
            seconds = item["時刻"]
            if type(seconds) not in (int, float):
                return text
            instant = clock.local + timedelta(seconds=seconds - clock.anchor)
            item["時刻"] = instant.isoformat(timespec="milliseconds")
            item["時刻補正"] = True
            item["起動秒"] = seconds
            result = json.dumps(item, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
            return result if len(result.encode("utf-8")) <= MAX_ENTRY else text

        self.recent = deque((date_line(text) for text in self.recent), maxlen=self.recent.maxlen)
        self.events = deque(((date_line(row.decode("utf-8").rstrip("\n")) + "\n").encode("utf-8")
                             for row in self.events), maxlen=self.events.maxlen)

    def emit(self, record):
        text = record.getMessage()
        self.recent.append(text)
        if record.levelno < logging.INFO:
            return
        line = (text + "\n").encode("utf-8")
        size = sum(map(len, self.events)) + len(line)
        while len(self.events) >= self.events.maxlen or size > MAX_FILE:
            # 優先枠が埋まったら同じ種類の古い行から引き継ぐ。先頭の起動記録を
            # 接続の繰り返しで失うと、無線ログを今回の起動に関連付けられなくなる。
            index = 0
            if self.keep:
                kinds = []
                for row in self.events:
                    kind = json.loads(row)["イベント"]
                    if kind not in self.keep:
                        break
                    kinds.append(kind)
                    if len(kinds) == 24:
                        break
                index = len(kinds)
                if index == min(len(self.events), 24):
                    index = next((i for i, name in enumerate(kinds) if name in kinds[i + 1:]), 0)
            size -= len(self.events[index])
            del self.events[index]
        self.events.append(line)
        if self.path is not None:
            try:
                temporary = self.path.with_suffix(".new")
                temporary.write_bytes(b"".join(self.events))
                temporary.replace(self.path)
            except OSError:
                pass  # 診断不能でも制御を継続する。


class LogReader:
    """接続ごとの読み取り専用スナップショット。ページ途中の追記で件数をずらさない。"""

    def __init__(self, snapshot, *, page_bytes=12000):
        if not 256 <= page_bytes <= 12000:
            raise ValueError("log page size")
        self.snapshot, self.limit = snapshot, page_bytes
        self.pages = []

    def read(self, page):
        if type(page) is not int or page < 1:
            raise ValueError("log page")
        if page == 1:
            self.pages = []
            pages, entries, size, total = [], [], 0, 0
            for row in self.snapshot():
                if not isinstance(row, dict) or tuple(row)[:4] != FIELDS:
                    raise ValueError("log entry")
                n = len(json.dumps(row, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()) + 1
                total += n
                if n > min(MAX_ENTRY + 1, self.limit - 48) or total > 2 * MAX_FILE:
                    raise ValueError("log size")
                if size + n > self.limit - 48:
                    pages.append(entries)
                    entries, size = [], 0
                entries.append(row)
                size += n
            pages.append(entries)
            if len(pages) > 64:
                raise ValueError("too many pages")
            self.pages = pages
        if page > len(self.pages):
            raise ValueError("missing log page")
        return dict(page=page, entries=self.pages[page - 1], next=page + 1 if page < len(self.pages) else None)


def read_events(path):
    with path.open("rb") as stream:
        data = stream.read(MAX_FILE + 1)
    if not data or len(data) > MAX_FILE or not data.endswith(b"\n"):
        return None
    try:
        for line in data.splitlines():
            if len(line) > MAX_ENTRY:
                return None
            item = json.loads(line)
            if not isinstance(item, dict) or tuple(item)[:4] != FIELDS:
                return None
            timestamp = item["時刻"]
            if isinstance(timestamp, str):
                if datetime.fromisoformat(timestamp).tzinfo is None:
                    return None
                if "起動秒" not in item:
                    continue
                timestamp = item["起動秒"]
            if (type(timestamp) not in (float, int) or not math.isfinite(timestamp)
                    or not 0 <= timestamp < 10**10):
                return None
    except (TypeError, ValueError, RecursionError, OverflowError):
        return None
    return data


def export_events(fd, source, stop):
    """SD への同期は制御ループの外で行う。終了時には最後の切断を含める。"""
    previous = None
    while True:
        finishing = stop.is_set()
        try:
            data = read_events(source)
            if data and data != previous:
                os.lseek(fd, 0, os.SEEK_SET)
                remaining = memoryview(data)
                while remaining:
                    written = os.write(fd, remaining)
                    if written <= 0:
                        raise OSError("log write failed")
                    remaining = remaining[written:]
                os.ftruncate(fd, len(data))
                os.fsync(fd)
                previous = data
        except OSError:
            pass
        if finishing:
            break
        stop.wait(5)


if __name__ == "__main__":
    import sys
    stop = Event()
    signal.signal(signal.SIGTERM, lambda *_: stop.set())
    export_events(1, Path(sys.argv[1]), stop)
