# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

from fastapi import Request


def 端末ID(request: Request) -> str:
    """HTTPサーバーが認識した接続元。任意ヘッダーやフォームでは指定させない。"""
    return request.client.host if request.client else "localhost"


def 操作者情報(request: Request, user) -> dict:
    return {"利用者ID": user.利用者ID, "利用者名": getattr(user, "利用者名", None),
            "端末ID": 端末ID(request)}
