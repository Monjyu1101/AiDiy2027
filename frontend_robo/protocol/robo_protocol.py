"""AiDiy Robo 0.10.0. One authenticated, ordered connection. No product or hardware dependencies."""
from dataclasses import dataclass
import json
from math import ceil, isfinite
from secrets import randbelow
from time import monotonic
from typing import Callable
import unicodedata

PROTOCOL = "aidiy.robo"
VERSION = "0.10.0"
MAX_ID = 2**53 - 1
MAX_LINE = 16384


class Fault(Exception):
    """A request rejected without executing an alternative command."""

    def __init__(self, code, message, path=()):
        super().__init__(message)
        self.error = {"code": code}
        if path:
            self.error["path"] = list(path)


def _object(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError("duplicate JSON key")
    return result


def _finite(s):
    n = float(s)
    if not isfinite(n):
        raise ValueError("non-finite number")
    return n


def decode(data):
    if not data.endswith(b"\n") or len(data) > MAX_LINE or b"\n" in data[:-1]:
        raise ValueError("invalid line")
    obj = json.loads(data.decode("utf-8"), object_pairs_hook=_object, parse_float=_finite, parse_constant=_finite)
    # JSON escape sequences can contain unpaired surrogates even in valid UTF-8.
    json.dumps(obj, ensure_ascii=False, allow_nan=False).encode()
    return obj


def encode(obj):
    line = (json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n").encode()
    if len(line) > MAX_LINE:
        raise ValueError("oversized response")
    return line


def identifier(value):
    return type(value) is int and 1 <= value <= MAX_ID


def name(value):
    return (isinstance(value, str) and 1 <= len(value) <= 64 and value == value.strip()
            and unicodedata.is_normalized("NFC", value)
            and all(unicodedata.category(c) not in ("Cc", "Cs") for c in value))


def _definition(valid):
    if not valid:
        raise ValueError("invalid command definition")


def _schema(schema, *, output):
    """Reject unsupported constraints before advertising a command."""
    _definition(isinstance(schema, dict) and isinstance(schema.get("description", ""), str))
    kind = schema.get("type")
    nullable = isinstance(kind, list)
    if nullable:
        _definition(output and len(kind) == 2 and kind[1] == "null")
        kind = kind[0]
    fields = schema.keys() - {"type", "description"}
    if kind == "object":
        _definition(fields == {"properties", "required", "additionalProperties"})
        props, required = schema["properties"], schema["required"]
        _definition(isinstance(props, dict) and all(map(name, props)) and schema["additionalProperties"] is False
                    and isinstance(required, list) and len(required) == len(props)
                    and all(isinstance(k, str) for k in required) and set(required) == props.keys())
        for item in props.values():
            _schema(item, output=output)
    elif kind in ("integer", "number"):
        _definition(fields == {"minimum", "maximum", "x-unit"} and isinstance(schema["x-unit"], str)
                    and schema["x-unit"])
        for bound in (schema["minimum"], schema["maximum"]):
            _definition(type(bound) is int or (type(bound) is float and isfinite(bound)))
            if kind == "integer":
                _definition(abs(bound) <= MAX_ID and int(bound) == bound)
        _definition(schema["minimum"] <= schema["maximum"])
    elif kind == "string" and "enum" in schema:
        choices = schema["enum"]
        _definition(fields == {"enum"} and isinstance(choices, list) and len(choices) > int(nullable)
                    and (None in choices) == nullable and all(v is None or isinstance(v, str) and v for v in choices)
                    and len(set(choices)) == len(choices))
    elif kind in ("array", "string"):
        unit = "Items" if kind == "array" else "Length"
        low, high = schema.get("min" + unit), schema.get("max" + unit)
        _definition(type(low) is int and type(high) is int and 0 <= low <= high)
        if kind == "array":
            _definition(fields == {"minItems", "maxItems", "items"})
            _schema(schema["items"], output=output)
        else:
            _definition(fields == {"minLength", "maxLength"})
    else:
        _definition(kind == "boolean" and not fields)


def validate_definition(spec):
    """The published subset is intentionally narrower than general JSON Schema."""
    _definition(isinstance(spec, dict) and spec.get("kind") in ("read", "set", "action", "stop"))
    kind = spec["kind"]
    extra = {"action": {"autoStopMs", "onStop", "renewable"}, "stop": {"scope", "lock"}}
    _definition(spec.keys() == {"kind", "summary", "conditions", "params", "returns", "uses"} | extra.get(kind, set()))
    _definition(all(isinstance(spec[k], str) and spec[k] for k in ("summary", "conditions")))
    uses = spec["uses"]
    _definition(isinstance(uses, list) and all(map(name, uses)) and len(uses) == len(set(uses)))
    _definition(bool(uses) == (kind != "read" and spec.get("scope") != "all"))
    for field in ("params", "returns"):
        schema = spec[field]
        _schema(schema, output=field == "returns")
        _definition(schema["type"] == "object")
        if kind == "stop":
            _definition(not schema["properties"])
    if kind == "stop":
        _definition(type(spec["lock"]) is bool and spec["scope"] in ("device", "all")
                    and (not spec["lock"] or spec["scope"] == "all"))
    elif kind == "action":
        _definition(identifier(spec["autoStopMs"]) and spec["autoStopMs"] <= 60000
                    and type(spec["renewable"]) is bool and isinstance(spec["onStop"], str) and spec["onStop"])
    encode(dict(id=MAX_ID, result="OK", message="", data=spec))


def check(value, schema, path=()):
    """Validate the published, closed subset of JSON Schema on the Pi without extra packages."""
    kind = schema["type"]
    if isinstance(kind, list):
        if value is None and "null" in kind:
            return
        kind = kind[0]
    if kind == "object":
        if isinstance(value, dict):
            fields = schema["properties"]
            if value.keys() != fields.keys():
                key = min(value.keys() ^ fields.keys())
                raise Fault("INVALID_PARAMS", "項目の不足または定義にない項目です", (*path, key))
            for k, spec in fields.items():
                check(value[k], spec, (*path, k))
            return
    elif kind == "array":
        if isinstance(value, list) and schema["minItems"] <= len(value) <= schema["maxItems"]:
            for i, v in enumerate(value):
                check(v, schema["items"], (*path, i))
            return
    elif kind == "string":
        if isinstance(value, str):
            if "enum" in schema and value in schema["enum"]:
                return
            if "enum" not in schema and schema["minLength"] <= len(value) <= schema["maxLength"]:
                return
    elif kind in ("integer", "number"):
        if (type(value) in (int, float) and schema["minimum"] <= value <= schema["maximum"]
                and (kind == "number" or int(value) == value)):
            return
    elif kind == "boolean" and type(value) is bool:
        return
    raise Fault("INVALID_PARAMS", "型、範囲または選択肢を確認してください", path)


class StateBoard:
    """セッション内の機器間掲示板。観測は期限付き、設定は次の変更まで保持する。"""

    def __init__(self, schemas, *, valid_ms, clock=monotonic, constants=None, settings=None):
        if not schemas or not all(map(name, schemas)) or not identifier(valid_ms):
            raise ValueError("invalid state board")
        for schema in schemas.values():
            _schema(schema, output=True)
        self.schemas = schemas
        self.constants = decode(encode(constants or {}))
        for source, fixed in self.constants.items():
            if (source not in schemas or not isinstance(fixed, dict) or not all(map(name, fixed))
                    or schemas[source]["type"] != "object"
                    or fixed.keys() & schemas[source]["properties"].keys()):
                raise ValueError("invalid board constants")
        self.clock, self.valid_ms = clock, valid_ms
        self.sequence = self.generation = 0
        self.latest = None
        self._setting_schemas = {}
        self._settings = {}
        for source, (schema, initial) in (settings or {}).items():
            if not name(source) or source in schemas or schema.get("type") != "object":
                raise ValueError("invalid settings source")
            _schema(schema, output=True)
            self._setting_schemas[source] = schema
            check(initial, schema, (source,))
            self._settings[source] = decode(encode(initial))

    def set_values(self, source, values):
        """検証した一組を反映。変更前に取得を始めた観測を新設定と混ぜない。"""
        check(values, self._setting_schemas[source], (source,))
        if self._settings[source] != values:
            self._settings[source] = decode(encode(values))
            self.clear()
        return self.read_values(source)

    def read_values(self, source):
        return decode(encode(self._settings[source]))

    def clear(self):
        # 初期化や部品交換より前に開始した処理は、遅れて戻っても公開しない。
        self.generation += 1
        self.latest = None

    def begin(self):
        self.sequence += 1
        return self.generation, self.sequence, self.clock()

    def publish(self, ticket, values):
        generation, number, started = ticket
        if (generation != self.generation or not 1 <= number <= self.sequence
                or self.latest and number <= self.latest[0]
                or not 0 <= self.clock() - started < self.valid_ms / 1000):
            return None
        if not isinstance(values, dict) or values.keys() != self.schemas.keys():
            raise ValueError("incomplete state board")
        for source, schema in self.schemas.items():
            check(values[source], schema, (source,))
        # JSON 境界でコピーし、入力や他の読者の変更を持ち越さない。サイズ制限も共通。
        payload = {**values, **self._settings}
        for source, fixed in self.constants.items():
            payload[source] = {**payload[source], **fixed}
        data = encode({"更新番号": number, "掲示板": payload})
        self.latest = number, started, data
        return self.read()

    def read(self):
        if self.latest and 0 <= self.clock() - self.latest[1] < self.valid_ms / 1000:
            return decode(self.latest[2])
        return None


def _require(ok):
    if not ok:
        raise Fault("INVALID_REQUEST", "要求の項目を確認してください")


@dataclass(frozen=True)
class Operation:
    """Driver hooks are synchronous. Poll returns None, a completion value, or a stop reason."""
    stop: Callable[[], None]
    poll: Callable[[], dict | str | None]
    renew: Callable[[], None] | None = None
    deadline: Callable[[], float] | None = None

    def expires(self, now, spec):
        limit = now + spec["autoStopMs"] / 1000
        return min(limit, self.deadline()) if self.deadline else limit


@dataclass
class _Action:
    ident: int
    spec: dict
    op: Operation
    deadline: float
    state: str = "running"
    reason: str = ""
    value: dict | None = None

    def receipt(self, now):
        left = ceil(round((self.deadline - now) * 1000, 6)) if self.state == "running" else 0
        result = dict(action=self.ident, state=self.state,
                      remainingMs=min(self.spec["autoStopMs"], max(0, left)))
        if self.reason:
            result["reason"] = self.reason
        if self.value is not None:
            result["value"] = self.value
        return result


class Robot:
    """The translator may only prepare data. The trusted apply callback owns all effects."""

    def __init__(self, profile, devices, *, translate, apply, sync, stop, timing, clock=monotonic,
                 initializers=None, modules=None, logs=None, lifecycle=None, allow_updates=True):
        if (timing.keys() != {"syncMs", "validMs", "timeoutMs"} or not all(map(identifier, timing.values()))
                or not timing["syncMs"] < timing["validMs"] <= timing["timeoutMs"] <= 60000):
            raise ValueError("invalid timing")
        self.profile, self.devices, self.timing, self.clock = profile, devices, timing, clock
        self.translate, self.apply, self.sync, self.stop = translate, apply, sync, stop
        self._last = 0
        self._until = None
        self._actions, self._tokens, self._cuts = {}, {}, {}
        self._device_cuts = {}
        self._seq = 0
        self.closed = False
        self.locked = False
        self.init_opt_in = False
        self.initializers = initializers or {}
        self.lifecycle_opt_in = False
        self.lifecycle = lifecycle or {}
        if not self.lifecycle.keys() <= devices.keys() or not all(map(callable, self.lifecycle.values())):
            raise ValueError("invalid lifecycle target")
        self.module_opt_in = False
        self.modules = modules
        self.allow_updates = allow_updates
        self.logs = logs
        if modules and not modules.targets.keys() <= devices.keys():
            raise ValueError("unknown module target")
        self._catalogs = {(False, False, False): self._pages()}

    def _pages(self, include_init=False, include_modules=False, include_lifecycle=False):
        pages = []
        info = dict(protocol=PROTOCOL, version=VERSION, profile=self.profile, timing=self.timing)
        page = {}
        for device, (language, commands) in self.devices.items():
            if not name(device) or not name(language) or not commands or not all(name(cmd) for cmd in commands):
                raise ValueError("invalid device definition")
            for spec in commands.values():
                validate_definition(spec)
            entry = dict(language=language, commands=list(commands))
            if include_init and device in self.initializers:
                entry["init"] = True
            if include_lifecycle and device in self.lifecycle:
                entry.update(start=True, stop=True)
            if include_modules and self.allow_updates and self.modules and device in self.modules.targets:
                entry["module"] = True
            candidate = dict(info, devices={**page, device: entry}, next=MAX_ID)
            if len(json.dumps(candidate, ensure_ascii=False).encode()) > MAX_LINE - 256:
                if not page:
                    raise ValueError("device list too long")
                pages.append(dict(info, devices=page, next=len(pages) + 2))
                page = {}
            page[device] = entry
        pages.append(dict(info, devices=page, next=None))
        for page in pages:
            encode(dict(id=MAX_ID, result="OK", message="", data=page))
        return pages

    def _end(self, action, state, reason="", value=None):
        if action.state != "running":
            return
        try:
            action.op.stop()
        except Exception as exc:
            action.state, action.reason = "failed", "終了処理に失敗しました"
            self.locked = True
            raise Fault("DEVICE_FAULT", action.reason) from exc
        action.state, action.reason, action.value = state, reason, value
        if state != "completed":
            for resource in action.spec["uses"]:
                self._cuts[resource] = self._seq

    def stop_now(self, device=None, uses=()):
        """Stop without waiting for a translated command or its action number."""
        reason = "機器停止"
        if self.modules and self.modules.pending:
            self._tokens.clear()
            self.modules.cancel()
        if device is None:
            self._tokens.clear()
            reason = "強制停止" if self.locked else "全体停止"
        else:
            # An in-flight command on this device may use different resources.
            self._device_cuts[device] = self._seq
        for resource in uses:
            self._cuts[resource] = self._seq
        failure = None
        for key, action in self._actions.items():
            if device is None or key == device or not set(uses).isdisjoint(action.spec["uses"]):
                try:
                    self._end(action, "cancelled", reason)
                except Fault as exc:
                    # A fault in one actuator must not bypass the remaining stop callbacks.
                    failure = exc
        try:
            self.stop(device)
        except Exception as exc:
            self.locked = True
            raise Fault("DEVICE_FAULT", "停止を確認できません") from exc
        if failure:
            raise failure

    def _stop_command(self, device, spec):
        # Only the authenticated device definition decides scope. No caller options or aliases.
        if spec["lock"]:
            self.locked = True
        self.stop_now(device if spec["scope"] == "device" else None, spec["uses"])
        return {}

    def preempt(self, request):
        """Apply the stop immediately. The ordered handler will also acknowledge it."""
        if not isinstance(request, dict) or not identifier(request.get("id")):
            return
        if (request.get("method") == "stop" and self.lifecycle_opt_in
                and request.keys() == {"id", "method", "device"}
                and name(request["device"]) and request["device"] in self.lifecycle):
            # 先行する翻訳を直ちに無効にする。機器の休止処理は順序どおり一度だけ呼ぶ。
            self.stop_now()
            return
        if (request.get("method") == "executeCommand" and request.get("params") == {}
                and request.keys() == {"id", "method", "device", "command", "params"}):
            device, command = request["device"], request["command"]
            if name(device) and device in self.devices and name(command):
                spec = self.devices[device][1].get(command)
                if spec and spec["kind"] == "stop":
                    self._stop_command(device, spec)

    def close(self):
        if not self.closed:
            self.closed = True
            self.stop_now()

    def tick(self):
        if self.closed:
            return
        now = self.clock()
        if self._until is not None and now >= self._until:
            self.close()
            return
        if self.modules and self.modules.tick():
            self._tokens.clear()
        for action in self._actions.values():
            if action.state != "running":
                continue
            outcome = action.op.poll()
            if isinstance(outcome, str):
                self._end(action, "blocked", outcome)
            elif outcome is not None:
                try:
                    check(outcome, action.spec["returns"])
                except Fault:
                    self._end(action, "failed", "戻り値が定義と一致しません")
                else:
                    self._end(action, "completed", value=outcome)
            elif now >= action.deadline:
                self._end(action, "expired", "動作期限切れ")

    def _heartbeat(self, req):
        _require(not req.keys() - {"seen"})
        seen = req.get("seen", {})
        _require(isinstance(seen, dict) and all(name(k) and identifier(v) for k, v in seen.items()))
        self.sync(seen)
        now = self.clock()
        self._until = now + self.timing["timeoutMs"] / 1000
        self._tokens = {k: v for k, v in self._tokens.items() if now < v[0]}
        if len(self._tokens) >= 64:
            raise ValueError("too many heartbeats")
        token = randbelow(MAX_ID) + 1
        self._seq += 1
        self._tokens[token] = now + self.timing["validMs"] / 1000, self._seq
        return dict(sync=token)

    def _fresh(self, token, device, spec):
        if self.locked:
            raise Fault("STOP_LOCKED", "強制停止中です。状態を確認して再接続してください")
        _require(identifier(token))
        expiry, index = self._tokens.get(token, (0, 0))
        if (self.clock() >= expiry or index <= self._device_cuts.get(device, 0)
                or any(index <= self._cuts.get(k, 0) for k in spec["uses"])):
            raise Fault("STALE_SYNC", "操作の有効期限が切れました")

    def _manage(self, method, req):
        fields = {"device", "action"} | ({"sync"} if method == "renewAction" else set())
        _require(req.keys() == fields and name(req["device"]) and identifier(req["action"]))
        if self.locked and method == "renewAction":
            raise Fault("STOP_LOCKED", "強制停止中です")
        action = self._actions.get(req["device"])
        if not action or action.ident != req["action"]:
            raise Fault("UNKNOWN_ACTION", "該当する動作がありません")
        if method == "cancelAction":
            self._end(action, "cancelled", "個別中断")
        if method == "renewAction":
            if action.state != "running":
                raise Fault("ACTION_ENDED", "動作は終了しています")
            if not action.spec["renewable"]:
                raise Fault("NOT_RENEWABLE", "時間指定の動作は継続できません")
            self._fresh(req["sync"], req["device"], action.spec)
            action.op.renew()
            action.deadline = action.op.expires(self.clock(), action.spec)
        return action.receipt(self.clock())

    def _authorize_update(self, device, token):
        self._fresh(token, device, {"uses": ()})
        if any(action.state == "running" for action in self._actions.values()):
            raise Fault("BUSY", "全動作を停止してから更新してください")
        self.modules.targets[device].check_ready()
        if not self.modules.pending:
            self.stop_now()

    def _check_updating(self):
        if self.modules and self.modules.pending:
            raise Fault("BUSY", "モジュール更新中は操作できません")

    def _allowed(self, device, spec, req):
        if self.closed:
            raise ValueError("expired session")
        if spec["kind"] != "read":
            self._check_updating()
            self._fresh(req["sync"], device, spec)
            for key, action in self._actions.items():
                if action.state == "running" and (
                        key == device or not set(action.spec["uses"]).isdisjoint(spec["uses"])):
                    raise Fault("BUSY", "機器または使用箇所が動作中です")

    def read_logs(self, page):
        # 診断は認証済みの接続にひも付ける。同期・操作の期限は延ばさない。
        self.tick()
        _require(not self.closed and self._until is not None and identifier(page))
        if self.logs is None:
            raise Fault("UNKNOWN_METHOD", "ログ取得は未対応です")
        self._check_updating()
        if any(action.state == "running" for action in self._actions.values()):
            raise Fault("PRECONDITION", "停止中にログを取得してください")
        try:
            return self.logs.read(page)
        except (ValueError, TypeError, OverflowError, OSError) as exc:
            raise Fault("INVALID_REQUEST", "ログを先頭から取得してください") from exc

    async def loopback(self, request, *, allowed, sync, guard):
        """検査済みモジュールの単発動作。接続、同期、呼出先、実行直前の検査は親が指定する。"""
        _require(isinstance(request, dict) and request.keys() == {"device", "command", "params"})
        device, command = request["device"], request["command"]
        if (not name(device) or not name(command) or (device, command) not in allowed
                or device not in self.devices or self.devices[device][1].get(command, {}).get("kind") != "action"):
            raise Fault("UNKNOWN_COMMAND", "このモジュールの呼び出し先が許可されていません")
        # 通信上の id、同期番号の発行、権限変更、再帰呼び出しをモジュールに委ねない。
        return await self._invoke("executeCommand", dict(request, sync=sync), local_guard=guard)

    def cancel_loopback(self, device, action):
        """別の動作を止めないよう、親が記録した起動時の番号で中断する。"""
        return self._manage("cancelAction", dict(device=device, action=action))

    async def _invoke(self, method, req, *, local_guard=None):
        self.tick()
        if self.closed:
            raise ValueError("expired session")
        if method == "listDevices":
            page = req.get("page", 1)
            include_init = req.get("includeInit", False)
            include_modules = req.get("includeModules", False)
            include_lifecycle = req.get("includeLifecycle", False)
            options = (include_init, include_modules, include_lifecycle)
            _require(not req.keys() - {"page", "includeInit", "includeModules", "includeLifecycle"}
                     and all(isinstance(flag, bool) for flag in options))
            if options not in self._catalogs:
                self._catalogs[options] = self._pages(*options)
            pages = self._catalogs[options]
            _require(identifier(page) and page <= len(pages))
            if self._until is None:
                self._until = self.clock() + self.timing["timeoutMs"] / 1000
            if include_init:
                self.init_opt_in = True
            if include_lifecycle:
                self.lifecycle_opt_in = True
            if include_modules and self.allow_updates and self.modules:
                self.module_opt_in = True
            return pages[page - 1]
        _require(self._until is not None or method == "executeCommand")
        if method == "getLogs":
            _require(not req.keys() - {"page"})
            return self.read_logs(req.get("page", 1))
        if self.module_opt_in and method in self.modules.methods:
            was_busy = self.modules.pending is not None
            try:
                return self.modules.invoke(method, req, self._authorize_update)
            finally:
                if was_busy and not self.modules.pending:
                    self._tokens.clear()
        if method in ("start", "stop"):
            starting = method == "start"
            fields = {"device", "sync"} if starting else {"device"}
            _require(req.keys() == fields and name(req["device"]))
            device = req["device"]
            if not self.lifecycle_opt_in:
                raise Fault("UNKNOWN_METHOD", "機器の稼働・休止への対応を取得してください")
            if device not in self.lifecycle:
                raise Fault("UNKNOWN_DEVICE", "稼働・休止に対応する機器がありません")
            if starting:
                self._check_updating()
                self._fresh(req["sync"], device, {"uses": ()})
            self.stop_now()
            try:
                return self.lifecycle[device](starting)
            except Fault:
                raise
            except Exception as exc:
                raise Fault("DEVICE_FAULT", "機器の稼働状態を確認できません") from exc
        if method == "init":
            _require(req.keys() == {"device", "sync"} and name(req["device"]))
            self._check_updating()
            device = req["device"]
            if not self.init_opt_in:
                raise Fault("UNKNOWN_METHOD", "初期化対応を取得してください")
            if device not in self.initializers:
                raise Fault("UNKNOWN_DEVICE", "初期化できる機器がありません")
            self._fresh(req["sync"], device, {"uses": ()})
            self.stop_now()
            try:
                return self.initializers[device]()
            except Fault:
                raise
            except Exception as exc:
                raise Fault("INIT_FAILED", "機器を初期化できません") from exc
        if method == "heartbeat":
            return self._heartbeat(req)
        if method in ("renewAction", "getActionStatus", "cancelAction"):
            if method == "renewAction":
                self._check_updating()
            return self._manage(method, req)
        if method not in ("describeCommand", "executeCommand"):
            raise Fault("UNKNOWN_METHOD", "共通メソッドがありません")
        device, command = req.get("device"), req.get("command")
        _require(name(device) and name(command))
        if device not in self.devices:
            raise Fault("UNKNOWN_DEVICE", "機器がありません")
        spec = self.devices[device][1].get(command)
        if spec is None:
            raise Fault("UNKNOWN_COMMAND", "この機器に命令がありません")
        if method == "describeCommand":
            _require(req.keys() == {"device", "command"})
            return spec
        kind = spec["kind"]
        fields = {"device", "command", "params"} | ({"sync"} if kind in ("set", "action") else set())
        _require(req.keys() == fields)
        params = req["params"]
        check(params, spec["params"])
        if kind == "stop":
            return self._stop_command(device, spec)
        _require(self._until is not None)
        self._allowed(device, spec, req)
        if local_guard is not None:
            local_guard()
        plan = await self.translate(device, command, params)
        # Stopping, expiry, and loss of observations can occur while a worker is translating.
        self.tick()
        self._allowed(device, spec, req)
        if local_guard is not None:
            local_guard()
        value = plan if kind == "read" else self.apply(device, command, params, plan)
        if kind != "action":
            try:
                check(value, spec["returns"])
            except Fault as exc:
                self.close()
                raise Fault("DEVICE_FAULT", "戻り値が定義と一致しません") from exc
            return value
        if not isinstance(value, Operation) or spec["renewable"] != bool(value.renew):
            raise ValueError("invalid action driver")
        if local_guard is not None:
            # ループバックで行う動作には、外部からの継続指示を受け付けない。
            spec = dict(spec, renewable=False)
        now = self.clock()
        action = _Action(randbelow(MAX_ID) + 1, spec, value, value.expires(now, spec))
        self._actions[device] = action
        return action.receipt(now)

    async def handle(self, request):
        if self.closed:
            raise ValueError("closed session")
        if not isinstance(request, dict) or not identifier(request.get("id")) or request["id"] <= self._last:
            self.close()
            raise ValueError("invalid or repeated request id")
        self._last = request["id"]
        try:
            fields = dict(request)
            ident, method = fields.pop("id"), fields.pop("method", None)
            _require(isinstance(method, str))
            data = await self._invoke(method, fields)
            return dict(id=ident, result="OK", message="", data=data)
        except Fault as exc:
            if exc.error["code"] == "DEVICE_FAULT":
                self.close()
            return dict(id=self._last, result="NG", message=str(exc), data=None, error=exc.error)
        except Exception:
            self.close()
            raise
