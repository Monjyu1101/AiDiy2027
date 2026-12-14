# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""F文書の未登録原本。一時IDは所有者・期限付きで、確定時に一度だけ取得する。"""
from contextlib import contextmanager
from hashlib import sha256
import json
import os
from pathlib import Path
import re
from time import time
from uuid import uuid4

TTL = 24 * 60 * 60
MAX_PENDING = 20
_TOKEN = re.compile(r"[0-9a-f]{32}")


def root():
    # AI コアの共有プレビュー・リポジトリ内の一時領域とは分離する。
    return Path.home() / ".aidiy" / "temp" / "input" / "F文書内容"


def folder(owner):
    return root() / sha256(owner.encode("utf-8")).hexdigest()


def path_for(owner, token):
    if not _TOKEN.fullmatch(token):
        raise FileNotFoundError
    return folder(owner) / (token + ".pending")


def store(owner, filename, content):
    target = folder(owner)
    target.mkdir(mode=0o700, parents=True, exist_ok=True)
    pending = 0
    now = time()
    for candidate in target.iterdir():
        token, _, state = candidate.name.partition(".")
        if not _TOKEN.fullmatch(token) or state not in {"writing", "pending", "using"}:
            continue
        try:
            if now - candidate.stat().st_mtime >= TTL:
                candidate.unlink()
            else:
                pending += 1
        except FileNotFoundError:
            continue
    if pending >= MAX_PENDING:
        raise OverflowError
    token = uuid4().hex
    partial = target / (token + ".writing")
    with partial.open("xb") as stream:
        try:
            stream.write(json.dumps(filename).encode("ascii") + b"\n")
            stream.write(content)
            stream.flush()
        except BaseException:
            stream.close()
            partial.unlink(missing_ok=True)
            raise
    try:
        partial.rename(path_for(owner, token))
    finally:
        partial.unlink(missing_ok=True)
    return token


def discard(owner, token):
    path_for(owner, token).unlink(missing_ok=True)


@contextmanager
def claim(owner, token, max_bytes):
    pending = path_for(owner, token)
    if time() - pending.stat().st_mtime >= TTL:
        pending.unlink(missing_ok=True)
        raise FileNotFoundError
    active = pending.with_suffix(".using")
    pending.rename(active)
    try:
        with active.open("rb") as stream:
            filename = json.loads(stream.readline(8192))
            content = stream.read(max_bytes + 1)
        if not isinstance(filename, str) or not 0 < len(content) <= max_bytes:
            raise ValueError
        yield filename, content
    except BaseException:
        active.rename(pending)
        raise
    else:
        # すでにDBへ登録済み。一時ファイルの掃除に失敗しても再登録可能にはしない。
        try:
            active.unlink(missing_ok=True)
        except OSError:
            pass
