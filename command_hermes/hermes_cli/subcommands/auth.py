"""``hermes auth`` subcommand parser."""

from __future__ import annotations

import argparse
from typing import Callable


def build_auth_parser(subparsers, *, cmd_auth: Callable) -> None:
    """Attach the ``auth`` subcommand to ``subparsers``."""
    auth_parser = subparsers.add_parser("auth", help="AiDiy の設定状況・共有ログインを管理")
    auth_subparsers = auth_parser.add_subparsers(dest="auth_action")
    auth_add = auth_subparsers.add_parser("add", help="Codex / Grok CLI と共有する OAuth ログイン")
    auth_add.add_argument("provider", help="openai-codex または grok_oauth")
    auth_add.add_argument("--type", dest="auth_type", choices=["oauth"], help=argparse.SUPPRESS)
    # 値を argparse の「未知の引数」エラーに含めない。
    auth_add.add_argument("--api-key", help=argparse.SUPPRESS)
    auth_add.add_argument(
        "--no-browser", action="store_true", help="Do not auto-open a browser for OAuth login")
    auth_add.add_argument(
        "--browser", action="store_true",
        help="openai-codex only: sign in with the browser authorization-code (PKCE) flow on "
             "http://localhost:1455/auth/callback instead of the default device-code flow; falls back "
             "to device code when that port is busy (config: auth.codex_login_flow)")
    auth_add.add_argument(
        "--force-consent", action="store_true",
        help="Force the OAuth consent prompt to issue a fresh refresh token")
    auth_add.add_argument("--timeout", type=float, help="OAuth/network timeout in seconds")
    auth_list = auth_subparsers.add_parser("list", help="共有ログインと API キーの設定状況を表示")
    auth_list.add_argument("provider", nargs="?", help="プロバイダー名")
    for action, description in [
        ("status", "設定状況を表示"), ("refresh", "共有ログインを更新"),
        ("logout", "共有ログインからログアウト（Codex / Grok CLI にも反映）"),
    ]:
        command = auth_subparsers.add_parser(action, help=description)
        command.add_argument("provider", help="プロバイダー名")
    auth_parser.set_defaults(func=cmd_auth)
