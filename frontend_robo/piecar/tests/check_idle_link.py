"""Wi-Fi を使わず、実際の車体サーバーと PC の間隔を比較する停止中の連続試験。"""
import argparse
import asyncio
import json
from pathlib import Path
from time import monotonic

from test_serve import MAX_LINE, TOKEN, Control, MockMotor, Reading, Session, TestWire, handler


async def check(seconds, with_logs):
    motor = MockMotor()
    measurements = 0

    def sample():
        nonlocal measurements
        measurements += 1
        return Reading(23 + (measurements % 97) / 100, "00000")

    car = Session(Control(motor, sample))
    times = []
    synchronize = car.synchronize

    def record(ident, number):
        synchronize(ident, number)
        times.append(car.received)

    # 測定時刻を控え、ログの入力だけを模擬する。ページ分割・制御・期限は通常どおり。
    car.synchronize = record
    batches = 0

    def snapshot(compact):
        nonlocal batches
        batches += 1
        return [dict(時刻=i + 1, レベル="INFO", 機器名="前方距離計", イベント="測定集計",
                     正常=100 + i, 取得番号=batches) for i in range(512)]

    car.history._snapshot = snapshot
    server = await asyncio.start_server(handler(car, TOKEN), "127.0.0.1", 0,
                                        ssl=TestWire.server_tls, limit=MAX_LINE)
    async with server:
        port = server.sockets[0].getsockname()[1]
        client = await asyncio.create_subprocess_exec(
            "node", str(Path(__file__).with_suffix(".cjs")), str(port),
            str(Path(TestWire.tmp.name) / "cert"), str(seconds), "logs" if with_logs else "idle")
        longest = 0
        last = monotonic()
        try:
            async with asyncio.timeout(seconds + 75):
                while client.returncode is None:
                    now = monotonic()
                    if car.id:
                        longest = max(longest, now - last)
                    last = now
                    car.tick()
                    if motor.motion != (0, 0):
                        raise RuntimeError("停止状態を確認できません")
                    await asyncio.sleep(.04)
        finally:
            if client.returncode is None:
                client.kill()
            await client.wait()
            gap = max((b - a for a, b in zip(times, times[1:])), default=0)
            print(json.dumps(dict(同期受信=len(times), 最大受信間隔ms=round(1000 * gap, 1),
                                  車体監視最大間隔ms=round(1000 * longest, 1), 測定回数=measurements,
                                  ログ取得=batches, 停止=motor.motion == (0, 0)), ensure_ascii=False))
        if client.returncode or bool(batches) != with_logs or len(times) < 2:
            raise SystemExit("連続試験を完了できませんでした")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--秒数", type=int, default=245)
    parser.add_argument("--ログなし", action="store_true", help="センサーの更新だけを確認し、ログ転送の有無を比較")
    args = parser.parse_args()
    if not 3 <= args.秒数 <= 3600:
        parser.error("秒数は 3 ～ 3600 で指定してください")
    TestWire.setUpClass()
    try:
        asyncio.run(check(args.秒数, not args.ログなし))
    finally:
        TestWire.tearDownClass()
