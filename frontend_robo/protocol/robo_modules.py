"""AiDiy Robo の任意拡張。認証済みの 1 接続につき同時に 1 機器だけを更新する。"""
import asyncio
import base64
from hashlib import sha256
import re
from secrets import randbelow

from robo_protocol import Fault, MAX_ID, identifier, name

METHODS = {"getModuleStatus", "beginModuleUpdate", "beginModuleRemoval", "writeModuleChunk",
           "commitModuleUpdate", "cancelModuleUpdate"}
CHUNK = 4096
MAX_BYTES = 32768
TIMEOUT = 15


def require(ok):
    if not ok:
        raise Fault("INVALID_REQUEST", "モジュール更新の項目を確認してください")


def unbase64(data, limit):
    require(isinstance(data, str) and 0 < len(data) <= (limit + 2) // 3 * 4)
    try:
        raw = base64.b64decode(data, validate=True)
    except ValueError as exc:
        raise Fault("INVALID_REQUEST", "転送データが不正です") from exc
    require(0 < len(raw) <= limit and base64.b64encode(raw).decode("ascii") == data)
    return raw


def manifest(info, limit):
    require(isinstance(info, dict) and info.keys() == {"format", "baseSha", "version", "size", "sha", "signature"}
            and name(info["format"]) and identifier(info["version"])
            and identifier(info["size"]) and info["size"] <= min(limit, MAX_BYTES)
            and all(isinstance(info[k], str) and re.fullmatch("[0-9a-f]{64}", info[k]) for k in ("baseSha", "sha"))
            and len(unbase64(info["signature"], 64)) == 64)


def signed_message(identity, device, info):
    """同じコードを別の車両、機器、更新元に流用できないよう署名対象を固定する。"""
    require(name(identity) and name(device))
    return "\n".join(("aidiy.robo.module.v1", info["format"], identity, device, info["baseSha"],
                      str(info["version"]), str(info["size"]), info["sha"], "")).encode("utf-8")


def removal_manifest(info):
    require(isinstance(info, dict) and info.keys() == {"format", "version", "highestVersion", "sha", "signature"}
            and name(info["format"]) and identifier(info["version"]) and identifier(info["highestVersion"])
            and info["version"] <= info["highestVersion"]
            and isinstance(info["sha"], str) and re.fullmatch("[0-9a-f]{64}", info["sha"])
            and len(unbase64(info["signature"], 64)) == 64)


def removal_message(identity, device, info):
    """登録時の署名や、復旧前の版に対する除去要求は使い回せない。"""
    require(name(identity) and name(device))
    return "\n".join(("aidiy.robo.module.remove.v1", info["format"], identity, device,
                      str(info["version"]), str(info["highestVersion"]), info["sha"], "")).encode("utf-8")


class ModuleUpdates:
    """target.prepare は隔離試験、activate は待機なしの確定、discard は候補だけの破棄。"""

    methods = METHODS

    def __init__(self, targets, clock):
        self.targets, self.clock = targets, clock
        self.pending = None
        self.results = {}
        self.tasks = set()

    def _finish(self, state):
        job, self.pending = self.pending, None
        self.results[job["device"]] = state
        task = job.get("task")
        if task and not task.done():
            task.cancel()
        if "trial" in job:
            self.targets[job["device"]].discard(job["trial"])

    def cancel(self):
        if self.pending:
            self._finish("cancelled")

    async def close(self):
        self.cancel()
        await asyncio.gather(*self.tasks, return_exceptions=True)

    def tick(self):
        job = self.pending
        if job and job["state"] == "failed":
            self._finish("failed")
            return True
        if job and self.clock() >= job["until"]:
            self.cancel()
            return True
        return False

    def _start_test(self, job):
        job["state"] = "testing"
        task = job["task"] = asyncio.create_task(self._test(job))
        self.tasks.add(task)
        task.add_done_callback(self.tasks.discard)

    async def _test(self, job):
        target = self.targets[job["device"]]
        try:
            if job["remove"]:
                trial = await target.prepare_removal(job["info"])
            else:
                trial = await target.prepare(job["info"], bytes(job["body"]))
        except Exception:
            if self.pending is job:
                job["state"] = "failed"
            return
        if self.pending is not job:
            target.discard(trial)
            return
        job.update(state="ready", trial=trial)

    def status(self, device):
        target = self.targets[device]
        job = self.pending
        status = dict(format=target.format, maxBytes=min(target.max_bytes, MAX_BYTES), chunkBytes=CHUNK,
                      version=target.version, sha=target.sha, highestVersion=target.highest,
                      state=self.results.get(device, "idle"), update=None, received=0)
        if job and job["device"] == device:
            status.update(state=job["state"], update=job["update"], received=len(job["body"]))
        return status

    def invoke(self, method, req, authorize):
        device = req.get("device")
        require(name(device))
        if device not in self.targets:
            raise Fault("UNKNOWN_DEVICE", "更新できる機器がありません")
        target, job = self.targets[device], self.pending
        if method == "getModuleStatus":
            require(req.keys() == {"device"})
            return self.status(device)
        if method in ("beginModuleUpdate", "beginModuleRemoval"):
            require(req.keys() == {"device", "sync", "info"})
            info = req["info"]
            remove = method == "beginModuleRemoval"
            if remove:
                removal_manifest(info)
                matches = (info["version"] == target.version and info["sha"] == target.sha
                           and info["highestVersion"] == target.highest)
            else:
                manifest(info, target.max_bytes)
                matches = (info["baseSha"] == target.sha and info["version"] > target.highest
                           and info["sha"] != target.sha)
            if job:
                raise Fault("BUSY", "別の更新が進行中です")
            if info["format"] != target.format or not matches:
                raise Fault("MODULE_CONFLICT", "形式、更新元または版が一致しません")
            authorize(device, req["sync"])
            self.pending = dict(device=device, update=randbelow(MAX_ID) + 1, info=dict(info), remove=remove,
                                state="receiving", body=bytearray(), until=self.clock() + TIMEOUT)
            if remove:
                self._start_test(self.pending)
            return self.status(device)
        fields = {"writeModuleChunk": {"offset", "data"}, "commitModuleUpdate": {"sync"},
                  "cancelModuleUpdate": set()}[method]
        require(req.keys() == {"device", "update"} | fields and identifier(req["update"]))
        if not job or device != job["device"] or req["update"] != job["update"]:
            raise Fault("UNKNOWN_UPDATE", "有効な更新番号がありません")
        if method == "cancelModuleUpdate":
            self.cancel()
        elif method == "writeModuleChunk":
            body, info = job["body"], job["info"]
            require(job["state"] == "receiving" and type(req["offset"]) is int and req["offset"] == len(body))
            piece = unbase64(req["data"], CHUNK)
            require(len(piece) == min(CHUNK, info["size"] - len(body)))
            body.extend(piece)
            if len(body) == info["size"]:
                if sha256(body).hexdigest() != info["sha"]:
                    self._finish("failed")
                    raise Fault("MODULE_INVALID", "モジュールの内容が一致しません")
                self._start_test(job)
        else:
            if job["state"] != "ready":
                raise Fault("PRECONDITION", "試験を通過した候補がありません")
            authorize(device, req["sync"])
            try:
                target.activate(job["trial"])
            except Exception as exc:
                self._finish("failed")
                raise Fault("MODULE_INVALID", "モジュールを確定できません") from exc
            del job["trial"]
            self._finish("removed" if job["remove"] else "updated")
        return self.status(device)
