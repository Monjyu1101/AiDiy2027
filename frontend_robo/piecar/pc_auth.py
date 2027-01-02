"""PieCar の操作 PC で使う接続設定と、初回登録用の認証キー。"""
import json
import os
from pathlib import Path
import re
import secrets
import tempfile

CERT = "piecar-wifi-cert.pem"
TOKEN = "piecar-wifi-token.txt"
PENDING = "piecar-wifi-token.pending"
DEFAULTS = {
    "name": "AiDiy PieCar Wi-Fi", "address": "172.31.250.1", "port": 18473,
    "certificate": CERT, "tokenFile": TOKEN,
}


def _create(path, data):
    """書き終わったファイルだけを公開し、別のセットアップが先に作った場合も上書きしない。"""
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as folder:
        source = Path(folder) / path.name
        with open(source, "xb", opener=lambda name, flags: os.open(name, flags, 0o600)) as stream:
            stream.write(data)
        try:
            os.link(source, path)
        except FileExistsError:
            pass


def _token(path):
    if path.resolve() != path or path.is_symlink() or not path.is_file() or path.stat().st_size > 132:
        raise ValueError("PieCar の認証キーの保存先を確認してください。")
    token = path.read_bytes().strip()
    if not re.fullmatch(rb"[A-Za-z0-9_-]{43,128}", token):
        raise ValueError("PieCar の認証キーの形式を確認してください。")
    return token


def pending_token(pc):
    """カードの書き込み前にも登録待ちキーの破損を検出する。"""
    path = pc / PENDING
    return _token(path) if os.path.lexists(path) else None


def prepare_project(root):
    """setup と build で共通。PC の認証情報はビルド先やイメージに含めない。"""
    profile = root.parents[1] / "_AIDIY/aidiy_piecar/piecar_wifi.json"
    return prepare_pc(profile, Path.home() / ".aidiy/frontend_robo")


def prepare_pc(profile, pc):
    """登録済み・登録待ちを区別し、再実行で車体との組み合わせを変えない。"""
    if profile.resolve() != profile or pc.resolve() != pc:
        raise ValueError("PieCar の接続設定または認証情報の保存先にリンクがあります。")
    if not profile.exists():
        _create(profile, (json.dumps(DEFAULTS, indent=2) + "\n").encode("utf-8"))
    settings = json.loads(profile.read_text(encoding="utf-8-sig"))
    if not isinstance(settings, dict) or not DEFAULTS.keys() <= settings.keys():
        raise ValueError("piecar_wifi.json の接続設定を確認してください。")
    if any(settings[k] != v for k, v in DEFAULTS.items()):
        return "PieCar の独自の接続設定と認証情報を保持しました。"
    cert, token, pending = pc / CERT, pc / TOKEN, pc / PENDING
    if any(file.is_symlink() for file in (cert, token, pending)):
        raise ValueError("PieCar の認証情報の保存先にリンクがあります。")
    if cert.exists() or token.exists():
        if not cert.is_file() or not cert.stat().st_size or not token.is_file():
            raise ValueError("PieCar の登録済み証明書と認証キーが揃っていません。元の組を復元してください。")
        _token(token)
        return "PieCar の登録済み証明書と認証キーを保持しました。"
    if pending.exists():
        result = "登録待ちの認証キーを保持しました。"
    else:
        _create(pending, (secrets.token_urlsafe(32) + "\n").encode("ascii"))
        result = "PC 用認証キーを作成しました。"
    _token(pending)
    return (f"PieCar　{result}この PC はまだ車体に登録されていません。"
            "Bluetooth・Wi-Fi Direct を使うには、新しい SD は初回設定、"
            "設定済みの SD は「2 台目の PC」の追加登録（--add-pc）を行ってください。")


def registration_token(pc, previous):
    """新規登録で一度だけ使う。カードの作り直しでは以前のトークンを使い回さない。"""
    if TOKEN not in previous:
        token = pending_token(pc)
        if token is not None:
            (pc / PENDING).unlink()
            return token
    return secrets.token_urlsafe(32).encode("ascii")
