"""制御の開始または接続失敗を起点に、PC・機器の JSONL または ROBO.LOG の記録を取り出す。"""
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


def matching_minute(stamp, minute):
    if minute is None:
        return True
    year, local = minute
    return (stamp is not None and (year is None or stamp.year == year)
            and stamp.strftime("%m/%d %H:%M") == local)


def transport(event):
    return event.get("通信", event["機器名"])


def connections(rows, minute, seconds, *, failed=False):
    # 認証前に止まった試行には「接続初期化」がない。時刻省略時は最後の失敗だけを選ぶ。
    selected = []
    for index, (stamp, boot, event) in enumerate(rows):
        if not matching_minute(stamp, minute):
            continue
        if failed:
            if event["レベル"] not in ("WARNING", "ERROR", "CRITICAL") or not event.get("失敗箇所"):
                continue
        else:
            # PC は認証後に機器一覧を確認した READY、機器は従来どおり接続初期化を起点にする。
            pc = (event["機器名"] == "PC" and event["イベント"] == "制御接続"
                  and event.get("段階") == "READY" and event["レベル"] == "INFO")
            device = event["機器名"] in ("車体", "本体") and event["イベント"] == "接続初期化"
            if stamp is None or not (pc or device):
                continue
        selected.append(index)
    if failed and minute is None:
        selected = selected[-1:]
    for index in selected:
        stamp, boot, event = rows[index]
        matches = []
        scoped = failed or event["機器名"] == "PC"
        for earlier, start, item in reversed(rows[:index]):
            if scoped and transport(item) != transport(event):
                continue
            # 接続し直して PC の時計や時差が変わっても、起動秒の差はそのまま使える。
            if boot is not None and start is not None:
                elapsed = boot - start
            elif earlier is not None and stamp is not None:
                elapsed = (stamp - earlier).total_seconds()
            else:
                continue
            if 0 <= elapsed <= seconds:
                matches.append(item)
            if scoped and item["イベント"] in ("接続開始", "接続待機", "巡回探索で接続待機"):
                break
        yield [*reversed(matches), event]


def nearby(rows, group, seconds):
    # 登録前は共有の接続番号がない。時差を換算した同一方式の候補だけを示し、自動対応付けはしない。
    event = group[-1]
    if not isinstance(event["時刻"], str):
        return []
    end = datetime.fromisoformat(event["時刻"])
    return [row for stamp, _, row in rows if stamp is not None
            and transport(row) == transport(event)
            and -seconds <= (stamp - end).total_seconds() <= seconds]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ログ", type=Path, help="PC の接続ログ、リモコンで保存した .jsonl または起動用 SD の ROBO.LOG")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--接続", metavar="日時", help="PC の制御接続または機器の接続初期化の現地日時（12/25 18:15 または 2026-12-25T18:15）")
    mode.add_argument("--失敗", metavar="日時", nargs="?", const="", help="指定した分の接続失敗。省略すると直近の失敗")
    parser.add_argument("--対照", type=Path, help="成功・失敗の照合に使うもう一方の JSONL")
    parser.add_argument("--秒", type=int, default=60, help="遡る秒数。対照側は前後の秒数（既定 60）")
    args = parser.parse_args()
    failed = args.失敗 is not None
    if args.秒 < 0:
        parser.error("秒は 0 以上で指定してください。")
    try:
        minute = None if args.失敗 == "" else parse_minute(args.失敗 if failed else args.接続)
    except ValueError:
        parser.error("接続日時は 12/25 18:15 または 2026-12-25T18:15 の形式で指定してください。")
    try:
        rows = read_rows(args.ログ)
        others = read_rows(args.対照) if args.対照 else []
    except (OSError, ValueError) as error:
        parser.error(str(error))
    found = 0
    label = "接続失敗" if failed else "接続"
    for found, group in enumerate(connections(rows, minute, args.秒, failed=failed), 1):
        print(f"--- {label} {found}　{group[-1]['時刻']} ---")
        for item in group:
            print(json.dumps(item, ensure_ascii=False, separators=(",", ":")))
        if args.対照:
            matches = nearby(others, group, args.秒)
            if not matches:
                print("同じ通信方式と日時で照合できる記録がありません。時刻同期と保持範囲を確認してください。")
            else:
                print(f"--- 別ログの候補　前後 {args.秒} 秒。接続の同一性は未確認 ---")
                for item in matches:
                    print(json.dumps(item, ensure_ascii=False, separators=(",", ":")))
    if not found:
        print(f"該当する{label}がありません。ログの日付、日時同期、保持範囲を確認してください。", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
