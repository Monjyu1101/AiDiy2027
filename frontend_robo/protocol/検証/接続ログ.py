"""機器の JSONL または ROBO.LOG から指定した現地時刻の接続と、その直前の記録を取り出す。"""
import argparse
from datetime import datetime
import json
import math
from pathlib import Path
import sys


def read_rows(path):
    rows = []
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        if not line.strip():
            continue
        try:
            event = json.loads(line)
            when = event["時刻"]
            if not all(isinstance(event[k], str) for k in ("レベル", "機器名", "イベント")):
                raise ValueError
            stamp = datetime.fromisoformat(when) if isinstance(when, str) else None
            if stamp is not None and stamp.tzinfo is None:
                raise ValueError
            boot = event.get("起動秒") if stamp is not None else when
            if (stamp is None or boot is not None) and (
                    type(boot) not in (int, float) or not math.isfinite(boot) or boot < 0):
                raise ValueError
        except (KeyError, ValueError, TypeError, OverflowError, RecursionError) as error:
            raise ValueError(f"{number} 行目のログを読み取れません。") from error
        rows.append((stamp, boot, event))
    return rows


def parse_minute(text):
    if "/" in text:
        # 年の指定がない場合は記録の年を限定しない。2 月 29 日も受け付ける。
        stamp = datetime.strptime("2000/" + text, "%Y/%m/%d %H:%M")
        return None, stamp.strftime("%m/%d %H:%M")
    stamp = datetime.strptime(text, "%Y-%m-%dT%H:%M")
    return stamp.year, stamp.strftime("%m/%d %H:%M")


def connections(rows, minute, seconds):
    year, local = minute
    for index, (stamp, boot, event) in enumerate(rows):
        if (event["イベント"] != "接続初期化" or event["機器名"] not in ("車体", "本体") or stamp is None
                or (year is not None and stamp.year != year) or stamp.strftime("%m/%d %H:%M") != local):
            continue
        matches = []
        for earlier, start, item in rows[:index]:
            # 接続し直して PC の時計や時差が変わっても、起動秒の差はそのまま使える。
            if boot is not None and start is not None:
                elapsed = boot - start
            elif earlier is not None:
                elapsed = (stamp - earlier).total_seconds()
            else:
                continue
            if 0 <= elapsed <= seconds:
                matches.append(item)
        yield [*matches, event]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ログ", type=Path, help="リモコンで保存した .jsonl または起動用 SD の ROBO.LOG")
    parser.add_argument("--接続", required=True, metavar="日時", help="接続行の現地日時（12/25 18:15 または 2026-12-25T18:15）")
    parser.add_argument("--秒", type=int, default=60, help="接続の何秒前から見るか（既定 60）")
    args = parser.parse_args()
    if args.秒 < 0:
        parser.error("秒は 0 以上で指定してください。")
    try:
        minute = parse_minute(args.接続)
    except ValueError:
        parser.error("接続日時は 12/25 18:15 または 2026-12-25T18:15 の形式で指定してください。")
    try:
        rows = read_rows(args.ログ)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    found = 0
    for found, group in enumerate(connections(rows, minute, args.秒), 1):
        print(f"--- 接続 {found}　{group[-1]['時刻']} ---")
        for item in group:
            print(json.dumps(item, ensure_ascii=False, separators=(",", ":")))
    if not found:
        print("該当する接続がありません。ログの日付、日時同期、保持範囲を確認してください。", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
