# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
"""Hermes の再移植例を一時フォルダで往復し、指定時だけローカルの Git 履歴と照合する。"""
from __future__ import annotations

import argparse
import ast
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import tomllib
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))
import _verify as layout

TAG = "v1.1.2"
COMMIT = "d8778557d325ba4ad5c7da02ec9717c7e7b72e66"
HISTORY = "001-shared-retry-delay.patch"
BEFORE = "b2818da31ca14ec80ec321356f26cd709d7b44f6"
AFTER = "7110a05368a40b1a785a2be213384aea2b8da0f8"
# ファイルの抜け落ちとパッチ間の重複を検出する。各ファイルの差分は一つにまとめる。
SAMPLES = {
    "002-cli-and-models.patch": 11,
    "003-shared-auth.patch": 10,
    "004-secrets-and-redaction.patch": 12,
    "005-session-and-tui.patch": 12,
    "006-mcp.patch": 7,
    "007-identity-and-version.patch": 10,
    "008-cli-distribution.patch": 12,
    "009-terminal-and-approval.patch": 6,
    "010-transport-limits.patch": 23,
    "011-text-normalization.patch": 71,
}
DIRS = dict(layout.MIRRORED_DIRS)
HEADER = re.compile(
    rb"^diff --git a/([A-Za-z0-9._/-]+) b/\1\n"
    rb"index ([0-9a-f]{40})\.\.([0-9a-f]{40}) 100(?:644|755)\n"
    rb"--- a/\1\n\+\+\+ b/\1\n", re.MULTILINE,
)


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def git(directory: Path, *args: str, data: bytes = b"") -> bytes:
    # 親の作業ツリー・インデックス指定を継承せず、部分クローンの不足分も自動取得しない。
    env = {k: os.environ[k] for k in (
        "PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "TMPDIR",
    ) if k in os.environ}
    env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull,
               GIT_NO_LAZY_FETCH="1", GIT_TERMINAL_PROMPT="0", GIT_OPTIONAL_LOCKS="0")
    result = subprocess.run(
        ["git", "-c", "core.autocrlf=false", *args], cwd=directory, env=env, input=data,
        capture_output=True, timeout=120, check=False,
    )
    if result.returncode:
        reason = result.stderr.decode("utf-8", errors="replace").splitlines()
        raise ValueError(f"git {args[0]} ({directory}) {reason[0] if reason else result.returncode}")
    return result.stdout


def local_path(name: str) -> str | None:
    if name in layout.ROOT_FILES:
        return layout.ROOT_FILES[name]
    folder, _, tail = name.partition("/")
    if not tail:
        if name.endswith(".py") and name not in layout.EXCLUDED_ROOT_PY:
            return "base/" + name
    elif folder in DIRS and layout._in_scope(name):
        return f"{DIRS[folder]}/{tail}"
    return None


def blob(data: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def source(path: Path, expected: str) -> bytes:
    data = path.read_bytes()
    if blob(data) == expected:
        return data
    if b"\0" not in data[:8000]:
        data = data.replace(b"\r\n", b"\n")
    require(blob(data) == expected, f"ファイル全体が差分の記録と不一致 {path}")
    return data


def read_patches(expected: dict[str, int]) -> tuple[bytes, dict[str, str], dict[str, str]]:
    patches, before, after = [], {}, {}
    for filename, count in expected.items():
        data = (HERE / filename).read_bytes()
        require(b"\r" not in data, f"{filename} は LF で保存してください")
        headers = HEADER.findall(data)
        require(len(headers) == count == data.count(b"diff --git "), f"{filename} の書式または件数が不一致")
        for raw, old, new in headers:
            name = raw.decode("ascii")
            require(not name.startswith("/") and not {"", ".", "..", ".git"}.intersection(name.split("/")),
                    f"{filename} のパスが不正 {name}")
            require(name not in before, f"パッチ間でファイルが重複 {name}")
            before[name], after[name] = old.decode("ascii"), new.decode("ascii")
        patches.append(data)
    return b"".join(patches), before, after


def roundtrip(patch: bytes, initial: dict[str, bytes], expected: dict[str, str], *, reverse=False) -> None:
    """同じ順序でも往復できる独立した差分。対象外を含めファイルの増減も許さない。"""
    with tempfile.TemporaryDirectory(prefix="hermes-patch-") as work:
        root = Path(work)
        git(root, "init", "-q", "--template=")
        for name, data in initial.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        for backwards in (reverse, not reverse):
            flags = ("--reverse", "--whitespace=nowarn") if backwards else ("--whitespace=error",)
            git(root, "apply", "--check", *flags, "-", data=patch)
            git(root, "apply", *flags, "-", data=patch)
            files = {p.relative_to(root).as_posix() for p in root.rglob("*")
                     if ".git" not in p.relative_to(root).parts and p.is_file()}
            require(files == initial.keys(), "適用後のファイル構成が変わりました")
            for name, start in initial.items():
                actual = (root / name).read_bytes()
                ok = blob(actual) == expected[name] if backwards == reverse else actual == start
                require(ok, f"往復後の内容が一致しません {name}")


def git_blobs(repo: Path, files: dict[str, str]) -> dict[str, bytes]:
    """固定タグの blob を読む。比較元の作業ファイルや現在ブランチは使わない。"""
    refs = "".join(f"{oid}\n" for oid in files.values()).encode("ascii")
    data = git(repo, "cat-file", "--batch", data=refs)
    result, pos = {}, 0
    for name, oid in files.items():
        end = data.index(b"\n", pos)
        fields = data[pos:end].split()
        require(len(fields) == 3 and fields[1] == b"blob", f"Git に元ファイルがありません {name}")
        pos = end + 1
        end = pos + int(fields[2])
        result[name] = data[pos:end]
        require(blob(result[name]) == oid, f"Git の元ファイルが不一致 {name}")
        pos = end + 1
    return result


def tree(repo: Path, commit: str, *paths: str) -> dict[str, str]:
    listing = git(repo, "ls-tree", "-rz", "--full-tree", commit, "--", *paths)
    result = {}
    for row in listing.split(b"\0"):
        if row:
            meta, path = row.split(b"\t", 1)
            result[path.decode("utf-8")] = meta.split()[2].decode("ascii")
    return result


def constant(file: str, name: str) -> str:
    for node in ast.parse((ROOT / file).read_text(encoding="utf-8")).body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in node.targets):
            return ast.literal_eval(node.value)
    raise ValueError(f"{file} に {name} がありません")


def check_metadata() -> None:
    files = {p.name for p in HERE.glob("*.patch")}
    require(files == {HISTORY, *SAMPLES}, f"未登録または不足のパッチ {files ^ {HISTORY, *SAMPLES}}")
    require((HERE / ".gitattributes").is_file(), "パッチを LF で保持する .gitattributes がありません")
    stamp = json.loads((ROOT / "install-stamp.json").read_text(encoding="utf-8"))
    version = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]
    require(f"v{version}" == TAG and stamp["baseVersion"] == version and stamp["commit"] == COMMIT
            and stamp["source"] == "build" and stamp["distance"] == 0 and stamp["updateMechanism"] == "external"
            and stamp["displayVersion"] == version + " (2026.12.31) + AiDiy" == constant("hermes_cli/__init__.py", "AIDIY_DISPLAY_VERSION"),
            "上流の基準、配布版または表示版が一致しません")
    require(constant("core/prompt_builder.py", "DEFAULT_AGENT_IDENTITY")
            == constant("hermes_cli/default_soul.py", "DEFAULT_SOUL_MD")
            == (ROOT / "SOUL.md").read_text(encoding="utf-8").strip(), "3 か所の既定人格が不一致")
    for path in ("再移植の進め方.md", "再移植パッチ例/README.md", "NOTICE.md"):
        doc = (ROOT / path).read_text(encoding="utf-8")
        require(COMMIT in doc and TAG in doc, f"{path} の移植元が不一致")
    readme = (HERE / "README.md").read_text(encoding="utf-8")
    for file in sorted(files):
        require(f"]({file})" in readme, f"README.md からのリンクがありません {file}")
    for file in layout.AIDIY_OWNED:
        require((ROOT / file).is_file(), f"AiDiy 側で維持するファイルがありません {file}")
    require(len(list((ROOT / "optional-mcps").glob("*/manifest.yaml"))) == 65, "MCP カタログの件数が不一致")
    print(f"[OK] {TAG} / {stamp['displayVersion']} 版情報、既定人格、手引き、AiDiy 側の必須ファイル")


def check_inventory(mapped: set[str]) -> None:
    """旧版の残骸と、Git の除外規則で配布から落ちるファイルも検出する。"""
    if not (ROOT.parent / ".git").exists():
        print("[参考] AiDiy の Git 作業ツリーがないため、配布ファイルの過不足は未確認")
        return
    local = set(layout.AIDIY_OWNED) | {"再移植の進め方.md"}
    local.update(p.relative_to(ROOT).as_posix() for p in (ROOT / "optional-mcps").glob("*/manifest.yaml"))
    local.update(f"{HERE.name}/{name}" for name in (*SAMPLES, HISTORY, ".gitattributes", "README.md", "verify.py"))
    require(not mapped.intersection(local), "上流と AiDiy 側の対象ファイルが重複しています")
    files = git(ROOT, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ".")
    paths = {p.decode("utf-8") for p in files.split(b"\0") if p}
    present = {name for name in paths if (ROOT / name).is_file()}
    expected = mapped | local
    extra = present - expected
    missing = expected - present
    require(not extra, f"未分類のファイル {len(extra)} 件 {sorted(extra)[:5]}")
    require(not missing, f"Git の配布候補から不足 {len(missing)} 件 {sorted(missing)[:5]}")
    print(f"[OK] 本家由来 {len(mapped)} 件と AiDiy 側 {len(local)} 件のファイル一覧に過不足なし")


def check_upstream(repo: Path, patch_data: bytes, before: dict[str, str], after: dict[str, str]) -> None:
    commit = git(repo, "rev-parse", "--verify", f"{TAG}^{{commit}}").decode().strip()
    require(commit == COMMIT, f"{TAG} が想定する本家コミットを指していません")
    stamp = json.loads((ROOT / "install-stamp.json").read_text(encoding="utf-8"))
    require(int(git(repo, "show", "-s", "--format=%ct", COMMIT)) == stamp["commitDate"],
            "install-stamp.json の commitDate が不一致")
    tracked = tree(repo, COMMIT)
    for name, old in before.items():
        require(tracked.get(name) == old, f"パッチの適用前と本家が不一致 {name}")
    roundtrip(patch_data, git_blobs(repo, before), after)
    mapped = set()
    for name, oid in tracked.items():
        dest = local_path(name)
        if dest is None:
            continue
        require(dest not in mapped, f"移植先が重複 {dest}")
        mapped.add(dest)
        source(ROOT / dest, after.get(name, oid))
    require(len(mapped) == 8349, f"同梱範囲が変わりました {len(mapped)} 件")
    print(f"[OK] {TAG} の Git 原本から正適用 → 逆適用、同梱対象 {len(mapped)} 件を全文照合")
    check_inventory(mapped)


def check_history() -> None:
    repo = ROOT.parent
    require(git(repo, "rev-parse", f"{AFTER}^").decode().strip() == BEFORE, "001 の親コミットが不一致")
    data, before, after = read_patches({HISTORY: 3})
    for ref, files in ((BEFORE, before), (AFTER, after)):
        require(tree(repo, ref, *files) == files, f"001 が AiDiy の履歴と一致しません {ref}")
    roundtrip(data, git_blobs(repo, before), after)
    print("[OK] 001 旧 AiDiy の親コミットから正適用 → 逆適用、3 ファイルを全文照合")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, help=f"{TAG} のタグと Git オブジェクトがある本家リポジトリ")
    parser.add_argument("--history", action="store_true", help="旧版 001 も AiDiy の Git 履歴で往復確認")
    args = parser.parse_args()
    check_metadata()
    data, before, after = read_patches(SAMPLES)
    current = {}
    for name, oid in after.items():
        dest = local_path(name)
        require(dest is not None, f"移植対象外のファイル {name}")
        current[name] = source(ROOT / dest, oid)
    roundtrip(data, current, before, reverse=True)
    print(f"[OK] 002〜011 同梱ソース {len(current)} 件から逆適用 → 正適用、全文一致")
    if args.upstream:
        check_upstream(args.upstream.resolve(), data, before, after)
    if args.history:
        check_history()
    else:
        history, _, _ = read_patches({HISTORY: 3})
        git(ROOT.parent, "apply", "--stat", "-", data=history)
        print("[参考] 001 は書式のみ確認。旧コミットとの照合には --history を指定")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as exc:
        sys.exit(f"[NG] {exc}")
