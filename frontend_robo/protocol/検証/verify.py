"""仕様書の JSON と公開定義だけを検査する。機器やネットワークには接続しない。"""
from collections import Counter
import json
from pathlib import Path
import re
import sys

from jsonschema import Draft202012Validator as Schema

ROOT = Path(__file__).resolve().parents[1]
CAR = ROOT.parent / "piecar"
sys.path.insert(0, str(ROOT))
from robo_protocol import MAX_ID as ID_LIMIT, check as check_value, validate_definition, Fault
from robo_log import FIELDS, LogReader
from robo_modules import CHUNK, MAX_BYTES, METHODS, manifest, removal_manifest, unbase64
sys.path.insert(0, str(CAR / "raspi"))
from direct_pilot import NAME as PILOT, SPEC as PILOT_SPEC, validate as validate_plan
from piecar_devices import state_board


def unique(pairs):
    d = dict(pairs)
    if len(d) != len(pairs):
        raise ValueError("duplicate JSON key")
    return d


def parse(text):
    return json.loads(text, object_pairs_hook=unique)


def examples(path):
    for kind, block in re.findall(r"```(jsonl?)\n(.*?)\n```", path.read_text(encoding="utf-8"), re.S):
        for text in block.splitlines() if kind == "jsonl" else [block]:
            value = parse(text)
            assert len(json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()) <= 16383
            yield value


def labels(schema):
    for name, field in schema.get("properties", {}).items():
        yield name
        yield from labels(field)
    if "items" in schema:
        yield from labels(schema["items"])


def check_vocabulary(definitions):
    # この資料と PieCar で選んだ言語を検査する。共通プロトコルは言語を制限しない。
    for device, commands in definitions.items():
        if device == "Right arm":
            assert list(commands) == ["Raise"]
            continue
        for command, d in commands.items():
            for field in (device, command, *d["uses"], *labels(d["params"]), *labels(d["returns"])):
                assert re.search("[ぁ-んァ-ヶ一-龯]", field), (device, command, field)


def check_tables(path, devices, counts, covered):
    """早見表は device、command、params が別々の列にある。中点で示した選択肢は一つずつ検査する。"""
    columns = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.startswith("|"):
            columns = {}
            continue
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if not columns:
            header = {cell.split()[0]: i for i, cell in enumerate(cells) if cell}
            if {"`device`", "`command`", "`params`"} <= header.keys():
                columns = header
            continue
        if all(re.fullmatch(":?-+:?", cell) for cell in cells):
            continue
        params = parse(cells[columns["`params`"]].strip("`"))
        for device in cells[columns["`device`"]].split("・"):
            for command in cells[columns["`command`"]].split("・"):
                spec = devices[device][command]
                Schema(spec["params"]).validate(params)
                check_value(params, spec["params"])
                if "`data`" in columns:
                    value = parse(cells[columns["`data`"]].strip("`"))
                    Schema(spec["returns"]).validate(value)
                    check_value(value, spec["returns"])
                covered.add((device, command))
                counts["tableExamples"] += 1


def check(path, devices, counts, covered):
    pending, actions = {}, {}
    for msg in examples(path):
        # 機器間の例も本番の検査に通す。通信上の id を持つ要求・応答とは別に数える。
        if msg.keys() == {"更新番号", "掲示板"}:
            assert type(msg["更新番号"]) is int and msg["更新番号"] > 0
            board = state_board(lambda: 0.)
            parts = {device: dict(values) for device, values in msg["掲示板"].items()}
            # 車速などの固定項目はコアが付加する。公開後の値まで比較する。
            for device, fields in board.constants.items():
                for field in fields:
                    del parts[device][field]
            assert board.publish(board.begin(), parts)["掲示板"] == msg["掲示板"]
            counts["stateBoard"] += 1
            continue
        if msg.keys() == {"表示", "要求"}:
            validate_plan(msg, .30)
            counts["loopback"] += 1
            continue
        counts["messages"] += 1
        ident = msg["id"]
        assert type(ident) is int and 1 <= ident <= ID_LIMIT
        if "method" in msg:
            method = msg["method"]
            counts[method] += 1
            fields = {
                "listDevices": set(), "describeCommand": {"device", "command"}, "heartbeat": set(),
                "executeCommand": {"device", "command", "params"}, "getActionStatus": {"device", "action"},
                "renewAction": {"device", "action", "sync"}, "cancelAction": {"device", "action"},
                "init": {"device", "sync"}, "getLogs": set(),
                "start": {"device", "sync"}, "stop": {"device"},
                "getModuleStatus": {"device"},
                "beginModuleUpdate": {"device", "info", "sync"},
                "beginModuleRemoval": {"device", "info", "sync"},
                "writeModuleChunk": {"device", "update", "offset", "data"},
                "commitModuleUpdate": {"device", "update", "sync"},
                "cancelModuleUpdate": {"device", "update"},
            }[method]
            if method == "heartbeat" and "seen" in msg:
                fields.add("seen")
            if method in ("listDevices", "getLogs") and "page" in msg:
                fields.add("page")
            if method == "listDevices":
                for key in ("includeInit", "includeModules", "includeLifecycle"):
                    if key in msg:
                        assert type(msg[key]) is bool
                        fields.add(key)
            if method in ("init", "start", "stop") or method in METHODS:
                assert msg["device"] in devices
            if method == "beginModuleUpdate":
                manifest(msg["info"], MAX_BYTES)
            if method == "beginModuleRemoval":
                removal_manifest(msg["info"])
            if method == "writeModuleChunk":
                assert type(msg["offset"]) is int and 0 <= msg["offset"] < MAX_BYTES
                unbase64(msg["data"], CHUNK)
            if method in ("describeCommand", "executeCommand"):
                spec = devices[msg["device"]][msg["command"]]
                if method == "executeCommand" and Schema(spec["params"]).is_valid(msg["params"]):
                    covered.add((msg["device"], msg["command"]))
                if method == "executeCommand" and spec["kind"] in ("action", "set"):
                    fields.add("sync")
                if method == "executeCommand" and spec["kind"] == "stop":
                    assert msg["params"] == {}
                    counts["stops"] += 1
            assert msg.keys() == fields | {"id", "method"}, msg
            for key in ("sync", "action", "page", "update"):
                if key in msg:
                    assert type(msg[key]) is int and 0 < msg[key] <= ID_LIMIT
            if ident in pending:
                prior = pending[ident]
                if prior["method"] == "executeCommand":
                    Schema(devices[prior["device"]][prior["command"]]["params"]).validate(prior["params"])
            pending[ident] = msg
            continue
        assert msg["result"] in ("OK", "NG") and isinstance(msg["message"], str)
        ok = msg["result"] == "OK"
        assert msg.keys() == {"id", "result", "message", "data"} | (set() if ok else {"error"})
        data = msg["data"]
        if ok:
            assert isinstance(data, dict)
        else:
            assert data is None and msg["error"]["code"]
        req = pending.pop(ident, None)
        if req is None:
            continue  # 独立したエラー例
        method = req["method"]
        if method == "executeCommand":
            spec = devices[req["device"]][req["command"]]
            valid = Schema(spec["params"]).is_valid(req["params"])
            try:
                check_value(req["params"], spec["params"])
            except Fault as exc:
                assert not valid and exc.error["code"] == "INVALID_PARAMS"
                assert exc.error.get("path") == msg["error"].get("path")
            else:
                assert valid
            assert valid == (msg.get("error", {}).get("code") != "INVALID_PARAMS"), req
            counts["params"] += 1
        if not ok:
            continue
        if method == "listDevices":
            assert (data["protocol"], data["version"]) == ("aidiy.robo", "0.10.0")
            timing = data["timing"]
            assert 0 < timing["syncMs"] < timing["validMs"] <= timing["timeoutMs"]
            for dev, item in data["devices"].items():
                assert len(item["commands"]) == len(set(item["commands"]))
                assert set(item["commands"]) <= devices[dev].keys()
                if "init" in item:
                    assert req.get("includeInit") is True and item["init"] is True
                if "start" in item or "stop" in item:
                    assert req.get("includeLifecycle") is True and item["start"] is True and item["stop"] is True
                if "module" in item:
                    assert req.get("includeModules") is True and item["module"] is True
        elif method == "getLogs":
            assert data.keys() == {"page", "entries", "next"}
            assert type(data["page"]) is int and data["page"] == req.get("page", 1)
            assert 1 <= data["page"] <= 64 and isinstance(data["entries"], list)
            assert data["next"] is None or (data["entries"] and data["next"] == data["page"] + 1 <= 64)
            for row in data["entries"]:
                assert tuple(row)[:4] == FIELDS
                assert row["レベル"] in ("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL")
                assert all(isinstance(row[k], str) and 0 < len(row[k]) <= 64 for k in ("機器名", "イベント"))
            assert LogReader(lambda: data["entries"]).read(1)["entries"] == data["entries"]
        elif method in METHODS:
            assert data.keys() == {"format", "maxBytes", "chunkBytes", "version", "sha", "highestVersion",
                                   "state", "update", "received"}
            assert 0 < data["maxBytes"] <= MAX_BYTES and data["chunkBytes"] == CHUNK
            assert 0 <= data["version"] <= data["highestVersion"] <= ID_LIMIT
            assert re.fullmatch("[a-f0-9]{64}", data["sha"])
            assert 0 <= data["received"] <= data["maxBytes"]
        elif method in ("init", "start", "stop"):
            assert data.keys() == {"devices"} and data["devices"].keys() <= devices.keys()
            assert data["devices"]
            for item in data["devices"].values():
                assert item.keys() == {"result", "message"}
                assert item["result"] in ("OK", "NG") and isinstance(item["message"], str)
        elif method == "describeCommand":
            assert data == devices[req["device"]][req["command"]], req
        elif method == "executeCommand" and spec["kind"] != "action":
            Schema(spec["returns"]).validate(data)
            check_value(data, spec["returns"])
        elif method in ("executeCommand", "getActionStatus", "renewAction", "cancelAction"):
            key = req["device"], data["action"]
            if method == "executeCommand":
                actions[key] = spec
            else:
                assert req["action"] == data["action"]
            spec = actions[key]
            assert 0 <= data["remainingMs"] <= spec["autoStopMs"]
            assert (data["state"] == "running") == (data["remainingMs"] > 0)
            if method == "renewAction":
                assert spec["renewable"] is True
            if data["state"] == "completed":
                Schema(spec["returns"]).validate(data["value"])
                check_value(data["value"], spec["returns"])
            elif data["state"] != "running":
                assert data["reason"]
        elif method == "heartbeat":
            assert 0 < data["sync"] <= ID_LIMIT
    # 概要には要求だけを抜粋した欄がある。
    for msg in pending.values():
        if msg["method"] == "executeCommand":
            Schema(devices[msg["device"]][msg["command"]]["params"]).validate(msg["params"])


def main():
    if not __debug__:
        raise RuntimeError("検査には通常モードの Python が必要です")
    future = parse((ROOT / "検証/命令定義例.json").read_text(encoding="utf-8"))
    car = parse((CAR / "raspi/commands.json").read_text(encoding="utf-8"))
    assert not future.keys() & car.keys()
    assert PILOT not in future and PILOT not in car
    devices = {**future, **car, PILOT: PILOT_SPEC}
    check_vocabulary(devices)
    counts = Counter()
    covered = set()
    for commands in devices.values():
        for d in commands.values():
            validate_definition(d)
            for key in ("params", "returns"):
                Schema.check_schema(d[key])
                counts["schemas"] += 1
    for path in (*ROOT.glob("*.md"), CAR / "プロトコル.md", CAR / "README.md"):
        try:
            check(path, devices, counts, covered)
            check_tables(path, devices, counts, covered)
        except Exception as exc:
            raise AssertionError(f"{path.name}: {exc}") from exc
    expected = {(name, cmd) for name, commands in devices.items() for cmd in commands}
    assert expected == covered, sorted(expected - covered)
    counts["commands"] = len(covered)
    assert counts["stateBoard"] and counts["loopback"]
    assert all(counts[name] for name in METHODS)
    assert all(counts[name] for name in "listDevices describeCommand heartbeat executeCommand getActionStatus renewAction cancelAction init start stop getLogs stops".split())
    print(dict(counts))


if __name__ == "__main__":
    main()
