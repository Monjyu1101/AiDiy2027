"""PC A の認証後に実行する更新受信処理。署名検証と保存は SD の固定部に委ねる。"""
import asyncio
import secrets

from direct_program import digest, header, integer
from direct_runtime import FORMAT, MAX_BYTES, verify


async def exchange(runtime, store, reader, writer, readline, encode):
    nonce = secrets.token_hex(32)
    writer.write(encode(dict(sync=FORMAT, bootstrap=runtime.bootstrap, runtime=runtime.sha,
                             trial=bool(runtime.trial), app=digest(store.source()), highest=store.highest,
                             nonce=nonce)))
    await asyncio.wait_for(writer.drain(), .5)
    command = await readline(reader, 5)
    if not isinstance(command, dict) or set(command) != {"proof", "program", "size"}:
        raise ValueError("invalid sync request")
    info = command["proof"]
    await asyncio.to_thread(verify, store, info)
    if (info["nonce"] != nonce or info["current"] != runtime.sha or info["bootstrap"] != runtime.bootstrap
            or not integer(command["size"], 0, MAX_BYTES)):
        raise ValueError("stale sync request")
    if info["runtime"] != runtime.sha:
        if runtime.trial or command["program"] is not None or not command["size"]:
            raise ValueError("invalid runtime request")
        body = await asyncio.wait_for(reader.readexactly(command["size"]), 10)
        await asyncio.to_thread(runtime.stage, info, body, store)
        writer.write(encode(dict(restart=FORMAT, runtime=info["runtime"])))
        try:
            await asyncio.wait_for(writer.drain(), 1)
        finally:
            runtime.restart.set()
        return None
    if command["size"] or runtime.trial and runtime.trial["info"]["app"] != info["app"]:
        raise ValueError("invalid application request")
    if header(command["program"])["sha"] != info["app"]:
        raise ValueError("wrong application digest")
    return info, command["program"]
