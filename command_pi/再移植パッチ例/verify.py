# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""Pi 再移植パッチの往復と元ソースを照合する。通信・インストール・実ツリーへの適用はしない。"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
PI = HERE.parent
TAG = "v1.12.0"
COMMIT = "145f6b3a1f9239e82e587ad60a17290227ae1b55"
SAMPLES = (
    "002-workspace.patch",
    "003-grok-and-api.patch",
    "004-auth-and-payload.patch",
    "005-cli-and-update.patch",
    "006-model-and-interactive.patch",
    "007-node-search.patch",
    "008-terminal-and-input.patch",
)
AUTH_SAMPLE = "004-auth-and-payload.patch"
OAUTH_SOURCES = (
    "apps/roam/src/api/v1/shared/providers.ts",
    "packages/coding-agent/src/core/client-identity.ts",
)
AUTH_PATHS = (
    *OAUTH_SOURCES, "packages/ai/src/providers/google-ai-ultra.ts", "packages/coding-agent/README.md",
    "packages/coding-agent/src/core/auth-guidance.ts", "packages/coding-agent/src/core/model-runtime.ts",
    "packages/coding-agent/src/core/sdk.ts", "packages/coding-agent/src/migrations.ts",
)
HISTORY = "001-tool-call-abort.patch"
PARENT = "14ab6219c426daf45eb8d7ffb329e2cb5f0bfeb4"
CHANGE = "b2818da31ca14ec80ec321356f26cd709d7b44f6"
LOOP = "packages/agent/src/agent-loop.ts"

# タグを同梱する際の除外・置換。test-workers や *.test.mjs は一括除外しない。
OMIT = {
    ".gitattributes", ".gitignore", "CONTRIBUTING.md", "pi-test.bat", "pi-test.ps1", "pi-test.sh",
    "scripts/git-hooks.mjs", "scripts/git-hooks.test.mjs", "scripts/pre-commit-stage.test.mjs",
    "packages/coding-agent/src/utils/tools-manager.ts",
}
GROK = (
    "packages/ai/catalog/providers/xai.ts", "packages/ai/src/auth/oauth/xai.ts",
    "packages/ai/src/providers/xai.models.ts", "packages/ai/src/providers/xai.ts",
)
LOCAL_DOCS = {"AGENTS.md", "README.md", "SECURITY.md"}
FORMATTING = {
    "apps/roam/docs/apps.md", "apps/roam/docs/page.md", "apps/roam/docs/recipes.md",
    "apps/roam/docs/things-decisions.md", "packages/chord/docs/plugin-authoring.md",
}
FIXTURE = "packages/durable/test/image-fixtures.ts"
# 同梱側にだけある、パッチから参照される実装。
SUPPORT = (
    "packages/ai/src/utils/aidiy-google-client.ts", "scripts/aidiy-google-client.test.mjs",
    "packages/coding-agent/src/core/aidiy-auth-policy.ts", "packages/coding-agent/src/core/aidiy-effort-routes.ts",
    "packages/coding-agent/src/core/aidiy-model-order.ts", "packages/coding-agent/src/core/aidiy-security.ts",
    "packages/coding-agent/src/utils/node-grep.ts", "packages/tui/src/file-search.ts",
    FIXTURE.replace("/test/", "/test-workers/"), *(path.replace("xai", "grok") for path in GROK),
)


def git(folder: Path, *args: str) -> bytes:
    # 検証用 Git に親の index・作業ツリーや個人設定を引き継がず、不足オブジェクトも取得しない。
    names = ("PATH", "SystemRoot", "TEMP", "TMP", "TMPDIR", "LANG")
    env = {key: os.environ[key] for key in names if key in os.environ}
    env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, GIT_NO_LAZY_FETCH="1")
    result = subprocess.run(
        ["git", "--no-optional-locks", "-C", str(folder), "-c", "core.autocrlf=false", "-c", "protocol.allow=never", *args],
        capture_output=True, env=env,
    )
    if result.returncode:
        raise ValueError(result.stderr.decode("utf-8", "replace").strip() or f"git {args[0]} に失敗")
    return result.stdout


def source(path: Path) -> bytes:
    data = path.read_bytes()
    return data if b"\0" in data else data.replace(b"\r\n", b"\n")


def blob(data: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def check_client_literals(data: bytes, name: str) -> None:
    if re.search(rb'(?:GOCSPX-|R09DU1BYL|[0-9]+-[A-Za-z0-9-]+\.apps\.googleusercontent\.com)', data):
        raise ValueError(f"Google OAuth の固定値を除去してください: {name}")


def baseline(upstream: Path, path: str) -> bytes:
    data = git(upstream, "cat-file", "blob", f"{COMMIT}:{path}")
    if path in OAUTH_SOURCES:
        # 削除行・一時ファイルにも本家専用の値を残さない。上流の宣言が変わったら再確認する。
        pattern = rb'(?m)^(\tclient(Id|Secret): )"([^"\r\n]+)",$'
        pairs = re.findall(pattern, data)
        if [key for _, key, _ in pairs] != [b"Id", b"Secret"]:
            raise ValueError(f"本家の OAuth クライアント宣言が変わりました: {path}")
        data = re.sub(pattern, rb'\1"",', data)
        if any(value in data for _, _, value in pairs):
            raise ValueError(f"本家の OAuth 固定値を除去できません: {path}")
    check_client_literals(data, path)
    return data


def make_auth_sample(upstream: Path, output: Path) -> None:
    """004 のみ新規ファイルに再生成する。Git に登録するのは空文字化を済ませた基準だけ。"""
    with tempfile.TemporaryDirectory(prefix="aidiy-pi-sample-") as folder:
        temp = Path(folder)
        git(temp, "init", "-q", "--template=")
        for path in AUTH_PATHS:
            target = temp / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(baseline(upstream, path))
        git(temp, "add", "-f", "--", *AUTH_PATHS)
        for path in AUTH_PATHS:
            data = source(PI / path)
            check_client_literals(data, path)
            (temp / path).write_bytes(data)
        data = git(temp, "-c", "diff.suppressBlankEmpty=true", "diff", "--full-index", "--no-ext-diff",
                   "--no-textconv", "--no-renames", "--no-color", "--", *AUTH_PATHS)
        check_client_literals(data, AUTH_SAMPLE)
        patch = temp / AUTH_SAMPLE
        patch.write_bytes(data)
        changes = headers(patch)
        if set(changes) != set(AUTH_PATHS):
            raise ValueError("004 の対象を再確認してください。")
        replay(temp, patch, changes, upstream=upstream)
        with output.open("xb") as stream:
            stream.write(data)
        print(f"OK  検証済みの 004 を出力しました: {output}")


def headers(patch: Path) -> dict[str, tuple[str, str]]:
    # 既存の通常ファイルの変更だけを扱う。追加・改名・削除は手引きの別枠で管理する。
    changes = {}
    data = source(patch)
    check_client_literals(data, patch.name)
    for block in re.split(r"^diff --git ", data.decode("utf-8"), flags=re.M)[1:]:
        match = re.match(
            r"a/([A-Za-z0-9_./-]+) b/\1\nindex ([0-9a-f]{40})\.\.([0-9a-f]{40}) 100644\n"
            r"--- a/\1\n\+\+\+ b/\1\n@@ ", block,
        )
        if not match:
            raise ValueError(f"{patch.name} のヘッダーが不正です。git diff --full-index を使用してください。")
        path, before, after = match.groups()
        if path in changes or any(part in ("", ".", "..", ".git") for part in path.split("/")):
            raise ValueError(f"{patch.name} の対象が不正または重複しています: {path}")
        changes[path] = (before, after)
    if not changes:
        raise ValueError(f"{patch.name} に差分がありません。")
    return changes


def check_blob(path: str, data: bytes, expected: str, stage: str) -> None:
    if blob(data) != expected:
        raise ValueError(f"{stage}が一致しません: {path}")


def replay(temp: Path, patch: Path, changes: dict[str, tuple[str, str]], *,
           upstream: Path | None = None, history: bool = False) -> None:
    """上流の実ファイルから正逆を検証。上流未指定時は現行から逆算し、両端の blob を検証。"""
    for path, (before, after) in changes.items():
        if history:
            start = git(PI.parent, "cat-file", "blob", f"{PARENT}:{path}")
            end = git(PI.parent, "cat-file", "blob", f"{CHANGE}:{path}")
        else:
            start = baseline(upstream, path) if upstream else None
            end = source(PI / path)
            check_client_literals(end, path)
        check_blob(path, end, after, "適用先ソース")
        if start is not None:
            check_blob(path, start, before, "適用元ソース")
        target = temp / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(start if start is not None else end)

    for reverse in ((False, True) if upstream or history else (True, False)):
        options = ["--reverse", "--whitespace=nowarn"] if reverse else ["--whitespace=error-all"]
        git(temp, "apply", "--no-index", *options, str(patch))
        for path, (before, after) in changes.items():
            check_blob(path, (temp / path).read_bytes(), before if reverse else after, "逆適用後" if reverse else "適用後")
    print(f"OK  {patch.name} ({len(changes)} ファイル)")


def audit(upstream: Path, patched: set[str]) -> None:
    """パッチに現れない本家ファイルも、同梱方針に従って照合する。"""
    tree = {}
    for entry in git(upstream, "ls-tree", "-rz", COMMIT).rstrip(b"\0").split(b"\0"):
        meta, path = entry.decode("utf-8").split("\t", 1)
        tree[path] = meta.split()[2]
    if not patched <= tree.keys():
        raise ValueError(f"本家にないパッチ対象: {sorted(patched - tree.keys())}")
    same = 0
    for path, oid in tree.items():
        local = PI / path
        if path in patched:
            continue
        if path == FIXTURE:
            local = PI / path.replace("/test/", "/test-workers/")
        elif path in GROK:
            if local.exists():
                raise ValueError(f"Grok への置換を確認してください: {path}")
            continue
        elif path in OMIT or path.startswith((".github/", ".husky/", ".pi/")) or "/test/" in path:
            continue
        elif path in LOCAL_DOCS:
            if not local.is_file():
                raise ValueError(f"AiDiy の文書がありません: {path}")
            continue
        elif path in FORMATTING:
            original = git(upstream, "cat-file", "blob", oid)
            if [line.strip() for line in original.strip().splitlines()] != [
                line.strip() for line in source(local).strip().splitlines()
            ]:
                raise ValueError(f"空白以外の変更があります: {path}")
            continue
        check_blob(path, source(local), oid, "パッチ対象外の本家ソース")
        if path != FIXTURE:
            same += 1
    print(f"OK  {TAG} {COMMIT} / 本家と同一 {same} 件、空白調整 {len(FORMATTING)} 件、fixture 1 件")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, help=f"{TAG} を含む本家 Pi のローカル Git リポジトリ")
    parser.add_argument("--history", action="store_true", help="AiDiy の元コミットと親コミットで 001 も検証")
    parser.add_argument("--write-auth-sample", type=Path, help="本家の固定値を除去し 004 を再生成する出力先（新規ファイル）")
    args = parser.parse_args()
    if args.upstream:
        commit = git(args.upstream, "rev-parse", "--verify", f"refs/tags/{TAG}^{{commit}}").decode().strip()
        if commit != COMMIT:
            raise ValueError(f"{TAG} のコミットが異なります。期待値 {COMMIT}")
    if args.write_auth_sample and (not args.upstream or args.history):
        parser.error("--write-auth-sample は --upstream と組み合わせ、--history は外してください。")
    package = json.loads((PI / "packages/coding-agent/package.json").read_text(encoding="utf-8"))
    if package.get("version") != TAG.removeprefix("v"):
        raise ValueError(f"coding-agent の版と修正例の基準 {TAG} が異なります。")
    for path in SUPPORT:
        if not (PI / path).is_file():
            raise ValueError(f"パッチと一緒に移植するソースがありません: {path}")
    for path in (*OAUTH_SOURCES, "packages/ai/src/utils/aidiy-google-client.ts"):
        check_client_literals(source(PI / path), path)
    if args.write_auth_sample:
        make_auth_sample(args.upstream, args.write_auth_sample)
        return
    extra = {p.name for p in HERE.glob("*.patch")} - set(SAMPLES) - {HISTORY}
    if extra:
        raise ValueError(f"未登録のパッチ: {sorted(extra)}")
    samples = {HERE / name: headers(HERE / name) for name in SAMPLES}
    if set(samples[HERE / AUTH_SAMPLE]) != set(AUTH_PATHS):
        raise ValueError("004 の対象が一致しません。")
    paths: set[str] = set()
    for patch, changes in samples.items():
        if paths.intersection(changes) or LOOP in changes:
            raise ValueError(f"{patch.name} の対象が重複しているか、履歴用の差分が混在しています。")
        paths.update(changes)
    if args.upstream:
        audit(args.upstream, paths)
    with tempfile.TemporaryDirectory(prefix="aidiy-pi-patches-") as folder:
        temp = Path(folder)
        for patch, changes in samples.items():
            replay(temp, patch, changes, upstream=args.upstream)
        print(f"OK  現行 {len(samples)} 本 / {len(paths)} ファイルの正逆照合")
        if args.history:
            previous = git(PI.parent, "rev-parse", "--verify", f"{CHANGE}^").decode().strip()
            changes = headers(HERE / HISTORY)
            if previous != PARENT or set(changes) != {"command_pi/" + LOOP}:
                raise ValueError("001 の履歴または対象が一致しません。")
            replay(temp, HERE / HISTORY, changes, history=True)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as exc:
        sys.exit(f"NG  {exc}")
