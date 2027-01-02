# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# AiDiy の公開利用条件は LICENSE を参照。
"""Gemini CLI の基準版、再移植パッチ、AiDiy の作業ツリーを照合する。"""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile


SAMPLES = Path(__file__).resolve().parent
GEMINI = SAMPLES.parent
ROOT = GEMINI.parent
OAUTH = "packages/core/src/code_assist/oauth2.ts"
ENV_FIXTURES = "packages/core/src/services/environmentSanitization.test.ts"
SANDBOX_FIXTURES = "packages/core/src/services/sandboxManager.test.ts"
WORKSPACES = ("", "packages/cli", "packages/core", "packages/devtools", "packages/test-utils")


def check(condition, message):
    if not condition:
        raise ValueError(message)


def git(directory, *args, data=None):
    # 呼び出し元の GIT_INDEX_FILE、Git フック、認証・プロキシ設定を持ち込まない。
    env = {k: os.environ[k] for k in ("PATH", "SystemRoot", "TMP", "TEMP", "TMPDIR") if k in os.environ}
    env.update(
        GIT_CONFIG_NOSYSTEM="1",
        GIT_CONFIG_GLOBAL=os.devnull,
        GIT_NO_LAZY_FETCH="1",
        GIT_NO_REPLACE_OBJECTS="1",
        GIT_OPTIONAL_LOCKS="0",
    )
    return subprocess.check_output(
        ["git", "-c", "core.longpaths=true", "-c", "core.autocrlf=false", "-C", str(directory), *args],
        input=data,
        env=env,
    )


def versions():
    def load(name):
        return json.loads((GEMINI / name).read_text(encoding="utf-8"))

    setup = (GEMINI / "_setup.py").read_text(encoding="utf-8")
    pins = re.findall(r'^PIN = "([0-9a-f]{40})"$', setup, re.MULTILINE)
    check(len(pins) == 1, "_setup.py の PIN を確認してください。")
    pin = pins[0]
    package = load("package.json")
    version = package["version"]
    match = re.fullmatch(r"(\d+\.\d+\.\d+)(?:-[\w.-]+)?(?:\+[\w.-]+)?", version)
    check(match, "上流の版番号を解釈できません。")
    display = match[1] + " (2026.12.31) + AiDiy"
    lock = load("package-lock.json")
    check(lock["version"] == version, "package-lock.json の版が一致しません。")
    for name in WORKSPACES:
        path = Path(name) / "package.json"
        manifest = load(path)
        check(
            manifest["version"] == lock["packages"][name]["version"] == version,
            f"{path} と lockfile の版を確認してください。",
        )
        if name in ("", "packages/cli"):
            check(
                manifest["config"]["sandboxImageUri"].endswith(":" + version),
                f"{path} のサンドボックスの版を確認してください。",
            )
    markers = {
        GEMINI / "AGENTS.md": (pin, display),
        GEMINI / "README.md": (version, display),
        GEMINI / "再移植の進め方.md": (pin, version, display),
        SAMPLES / "README.md": (pin, version, display),
        GEMINI / "packages/cli/src/utils/aidiyDisplayVersion.test.ts": (version, display),
    }
    for path, values in markers.items():
        text = path.read_text(encoding="utf-8")
        check(all(v in text for v in values), f"{path} の基準と表示版を確認してください。")
    print(f"上流 {version}  /  PIN {pin}  /  表示 {display}")
    return pin, version


def redact_oauth(source):
    # 固定値を Git の差分に含めない。上流が宣言方法を変えたら変換を止める。
    pattern = rb"const OAUTH_CLIENT_(ID|SECRET) =\s*'([^'\r\n]+)';"
    pairs = re.findall(pattern, source)
    check(
        [key for key, _ in pairs] == [b"ID", b"SECRET"],
        "上流 OAuth の宣言が変わりました。固定値の除去方法を再確認してください。",
    )
    clean = re.sub(
        pattern, lambda m: b"// AiDiy: upstream OAuth client " + m[1].lower() + b" removed.", source
    )
    return clean, [value for _, value in pairs]


def redact_environment_fixtures(source):
    # 上流の検査用リテラルも削除行に含めない。検査目的と形式は維持する。
    rules = {}
    for name, prefix in (
        (b"GITHUB_TOKEN_GHP", b"ghp_"),
        (b"GITHUB_TOKEN_GHO", b"gho_"),
        (b"GITHUB_TOKEN_GHU", b"ghu_"),
        (b"GITHUB_TOKEN_GHS", b"ghs_"),
        (b"GITHUB_TOKEN_GHR", b"ghr_"),
        (b"GITHUB_PAT", b"github_pat_"),
        (b"GH_TOKEN", b"ghp_"),
        (b"HOME", b"ghp_"),
        (b"MY_SAFE_VAR", b"ghp_"),
        (b"GEMINI_CLI_INTERNAL", b"ghp_"),
    ):
        rules[name] = (prefix, b"'" + prefix + b"' + 'x'.repeat(36)")
    rules[b"GOOGLE_KEY"] = (b"AIza", b"'AIza' + 'x'.repeat(35)")
    rules[b"AWS_KEY"] = (b"AKIA", b"'AKIA' + 'X'.repeat(16)")
    for name, prefix in (
        (b"STRIPE_SK_LIVE", b"sk_live_"),
        (b"STRIPE_RK_LIVE", b"rk_live_"),
        (b"STRIPE_SK_TEST", b"sk_test_"),
        (b"STRIPE_RK_TEST", b"rk_test_"),
    ):
        rules[name] = (prefix, b"'" + prefix + b"' + 'x'.repeat(24)")
    for name, prefix in (
        (b"SLACK_XOXB", b"xoxb-"),
        (b"SLACK_XOXA", b"xoxa-"),
        (b"SLACK_XOXP", b"xoxp-"),
        (b"SLACK_XOXB_2", b"xoxr-"),
    ):
        rules[name] = (
            prefix,
            b"'" + prefix + b"' + ['x'.repeat(12), 'x'.repeat(12), 'x'.repeat(8)].join('-')",
        )
    removed = []
    for name, (prefix, replacement) in rules.items():
        pattern = rb"(?m)^([ \t]*" + name + rb":[ \t]*)'(" + re.escape(prefix) + rb"[^'\r\n]+)'(,)"
        def replace(match):
            removed.append(match[2])
            return match[1] + replacement + match[3]
        source, count = re.subn(pattern, replace, source)
        expected = 2 if name == b"GITHUB_TOKEN_GHP" else 1
        check(count == expected, "上流の検査用キー形式が変わりました。対象: " + name.decode())
    check(
        all(value not in source for value in removed),
        "上流の検査用キーが残っています。変換方法を再確認してください。",
    )
    return source, removed


def redact_sandbox_fixtures(source):
    pattern = rb"(?m)^([ \t]*GITHUB_TOKEN:[ \t]*)'(ghp_[^'\r\n]+)'(,)"
    removed = []
    def replace(match):
        removed.append(match[2])
        return match[1] + b"'ghp_' + 'x'.repeat(36)" + match[3]
    clean, count = re.subn(pattern, replace, source)
    check(count == 1 and all(value not in clean for value in removed),
          "上流の Sandbox 検査用キー形式が変わりました。")
    return clean, removed


def index(directory):
    result = {}
    for entry in git(directory, "ls-files", "--stage", "-z").decode().split("\0"):
        if entry:
            info, name = entry.split("\t", 1)
            mode, oid, stage = info.split()
            check(stage == "0", f"未解決の競合があります。{name}")
            result[name] = (mode, oid)
    return result


def working_sources(temp, allowed, write=False):
    # 更新中の未追跡ファイルも検査し、ステージ前の内容を直接読む。
    tracked = index(GEMINI)
    others = git(GEMINI, "ls-files", "--others", "--exclude-standard", "-z").decode().split("\0")
    names = {p for p in set(tracked).union(others) if p and not p.startswith(SAMPLES.name + "/")}
    names -= {"AGENTS.md", "再移植の進め方.md"}
    names -= set(git(GEMINI, "ls-files", "--deleted", "-z").decode().split("\0"))
    unexpected = sorted(names - allowed)
    hint = (
        "追加するファイルの所属を --assign で指定してください。"
        if write
        else "パッチの対象外のファイルがあります。"
    )
    check(not unexpected, hint + "\n" + "\n".join(unexpected[:20]))
    files = sorted(names)
    modes = {}
    parents = set()
    for name in files:
        path = GEMINI / name
        if path.parent not in parents:
            check(path.parent.resolve() == path.parent, f"リンク経由のディレクトリは使用できません。{name}")
            parents.add(path.parent)
        check(
            path.is_file() and not path.is_symlink() and "\n" not in name, f"通常ファイルが必要です。{name}"
        )
        mode = tracked[name][0] if name in tracked else "100644"
        check(mode in ("100644", "100755"), f"リンクやサブモジュールは同期できません。{name}")
        if os.name != "nt":
            mode = "100755" if path.stat().st_mode & 0o100 else "100644"
        modes[name] = mode
    # hash-object --stdin-paths は入れ子の作業フォルダでも Git ルート基準で読む。
    paths = "".join((GEMINI / name).as_posix() + "\n" for name in files)
    hashes = (
        git(
            temp,
            "hash-object",
            *(["-w"] if write else []),
            "--no-filters",
            "--stdin-paths",
            data=paths.encode(),
        )
        .decode()
        .splitlines()
    )
    check(len(hashes) == len(files), "Git のハッシュ件数が一致しません。")
    return {p: (modes[p], oid) for p, oid in zip(files, hashes)}


def patch_paths(temp, content):
    stats = git(temp, "apply", "--numstat", "-z", "-", data=content)
    return [row.split(b"\t", 2)[2].decode() for row in stats.split(b"\0") if row]


def regenerate(temp, patches, excluded, assignments):
    """既存の差分から担当ファイルを読み、変更済みのソースからサンプルを作り直す。"""
    groups = {p.name[:3]: p.name for p in patches}
    owner = {}
    for patch in patches:
        for path in patch_paths(temp, patch.read_bytes()):
            check(owner.setdefault(path, patch.name) == patch.name, f"パッチの対象が重複しています。{path}")
    for group, path in assignments:
        check(group in groups, f"パッチ番号を 001～007 で指定してください。{group}")
        check(
            path and "\\" not in path and not Path(path).is_absolute() and ".." not in Path(path).parts,
            f"command_gemini からの相対パスを / 区切りで指定してください。{path}",
        )
        owner[path] = groups[group]

    start = git(temp, "write-tree").decode().strip()
    baseline = index(temp)
    files = working_sources(temp, (baseline.keys() | owner.keys()) - set(excluded), write=True)
    files.update({p: baseline[p] for p in excluded})
    git(temp, "read-tree", "--empty")
    entries = "".join(f"{mode} {oid}\t{p}\0" for p, (mode, oid) in files.items())
    git(temp, "update-index", "-z", "--index-info", data=entries.encode())
    # このスナップショットは行末空白も検査対象なのでバイナリ差分で保持する。
    (temp / ".git/info/attributes").parent.mkdir(exist_ok=True)
    (temp / ".git/info/attributes").write_text(
        "packages/cli/src/ui/components/__snapshots__/InputPrompt.test.tsx.snap -diff\n",
        encoding="utf-8",
        newline="\n",
    )
    raw = git(
        temp,
        "-c",
        "diff.suppressBlankEmpty=true",
        "-c",
        "core.quotePath=false",
        "diff",
        "--cached",
        "--binary",
        "--no-ext-diff",
        "--no-textconv",
        "--abbrev=7",
        "--find-renames=100%",
        start,
    )
    paths = patch_paths(temp, raw)
    chunks = re.split(rb"(?m)(?=^diff --git )", raw)[1:]
    check(len(chunks) == len(paths), "差分をファイルごとに区切れません。")
    unknown = sorted(set(paths) - owner.keys())
    check(not unknown, "新たな変更の所属を --assign で指定してください。\n" + "\n".join(unknown[:20]))
    for _, path in assignments:
        check(path in paths, f"--assign の対象に変更がありません。{path}")
    result = {p.name: bytearray() for p in patches}
    for path, chunk in zip(paths, chunks):
        result[owner[path]].extend(chunk)
    git(temp, "read-tree", start)
    sample_dir = temp / "patches"
    sample_dir.mkdir()
    for name, content in result.items():
        check(content, f"差分が空です。構成を見直してください。{name}")
        (sample_dir / name).write_bytes(content)
    return sorted(sample_dir.glob("*.patch"))


def check_reverse(patches):
    for patch in reversed(patches):
        git(ROOT, "apply", "--directory=command_gemini", "--reverse", "--check", str(patch))
    print("現行ソースへの逆適用チェック  7 本成功")


def reproduce(args, temp, pin, version, patches, output):
    upstream = args.upstream
    tag = f"refs/tags/v{version}"
    commit = git(upstream, "rev-parse", "--verify", tag + "^{commit}").decode().strip()
    check(commit == pin, "上流タグの実コミットと PIN が一致しません。")
    objects = git(upstream, "rev-parse", "--path-format=absolute", "--git-path", "objects").decode().strip()
    # 上流からオブジェクトだけを参照する。リンクや長い旧ファイル名を展開しない。
    git(temp, "init", "--quiet", "--template=")
    (temp / ".git/objects/info/alternates").write_text(objects + "\n", encoding="utf-8", newline="\n")
    git(temp, "read-tree", pin)
    base = index(temp)
    excluded = (SAMPLES / "軽量化除外一覧.txt").read_text(encoding="utf-8").splitlines()
    check(
        len(set(excluded)) == len(excluded) and set(excluded) <= base.keys(),
        "軽量化除外一覧に重複または上流に存在しないパスがあります。",
    )
    safe_oids = {}
    credentials = []
    for path, redact in (
        (OAUTH, redact_oauth),
        (ENV_FIXTURES, redact_environment_fixtures),
        (SANDBOX_FIXTURES, redact_sandbox_fixtures),
    ):
        masked, removed = redact(git(temp, "show", ":" + path))
        credentials.extend(removed)
        safe_oid = git(temp, "hash-object", "-w", "--stdin", data=masked).decode().strip()
        safe_oids[path] = safe_oid
        git(temp, "update-index", "--cacheinfo", f"100644,{safe_oid},{path}")
    if args.write_patches:
        patches = regenerate(temp, patches, excluded, args.assign)
    for value in credentials:
        check(
            all(value not in p.read_bytes() for p in patches),
            "上流の OAuth または検査用キーが残っています。配布しないでください。",
        )
    check_reverse(patches)
    for patch in patches:
        git(temp, "apply", "--cached", "--whitespace=error-all", str(patch))
    patched = git(temp, "write-tree").decode().strip()
    git(temp, "update-index", "--force-remove", "-z", "--stdin", data=("\0".join(excluded) + "\0").encode())
    expected = index(temp)
    oauth = git(temp, "show", ":" + OAUTH)
    check(
        b"aidiyGoogleOAuthApplication" in oauth and all(value not in oauth for value in credentials),
        "OAuth の固定値の除去と AiDiy 設定の利用を確認してください。",
    )
    check(
        expected["docs/CONTRIBUTING.md"] == ("100644", expected["CONTRIBUTING.md"][1]),
        "貢献ガイドのコピーと通常ファイル属性を確認してください。",
    )
    actual = working_sources(temp, expected.keys())
    changed = sorted(p for p in expected if expected[p] != actual.get(p))
    check(not changed, "不足、内容または実行属性の差異\n" + "\n".join(changed[:20]))
    print(f"正方向と作業ツリーが一致  {len(expected)} ファイル  /  除外 {len(excluded)} 件")
    ready = git(temp, "write-tree").decode().strip()
    git(temp, "read-tree", patched)
    for patch in reversed(patches):
        git(temp, "apply", "--cached", "--reverse", "--whitespace=nowarn", str(patch))
    reversed_index = index(temp)
    for path, safe_oid in safe_oids.items():
        check(reversed_index[path][1] == safe_oid, f"固定値除去済み基準への逆適用が一致しません。{path}")
        git(temp, "update-index", "--cacheinfo", f"{base[path][0]},{base[path][1]},{path}")
    check(
        git(temp, "write-tree") == git(temp, "rev-parse", pin + "^{tree}"),
        "逆適用後のツリーが上流と一致しません。",
    )
    print(f"逆方向と上流が一致  {len(base)} ファイル")
    if args.write_patches:
        output.mkdir(parents=True, exist_ok=False)
        for patch in patches:
            shutil.copyfile(patch, output / patch.name)
        print(f"照合済みパッチの出力先  {output}")
    elif output:
        git(temp, "read-tree", ready)
        output.mkdir(parents=True, exist_ok=False)
        git(temp, "checkout-index", "--all", "--prefix=" + output.as_posix() + "/")
        print(f"照合済みソースの出力先  {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, help="基準タグを含むローカルの上流 Git リポジトリ")
    outputs = parser.add_mutually_exclusive_group()
    outputs.add_argument("--export", type=Path, help="検証後にソースを展開する新規フォルダ")
    outputs.add_argument("--write-patches", type=Path, help="再生成したパッチを出力する新規フォルダ")
    parser.add_argument(
        "--assign",
        nargs=2,
        action="append",
        default=[],
        metavar=("番号", "相対パス"),
        help="再生成時に変更ファイルの所属を指定する。複数回指定可能",
    )
    args = parser.parse_args()
    if args.assign and not args.write_patches:
        parser.error("--assign は --write-patches と一緒に使用してください。")
    output = args.export or args.write_patches
    if output:
        if output.is_symlink():
            parser.error("出力先にリンクは指定できません。")
        output = output.resolve()
        if (
            not args.upstream
            or output.exists()
            or any(output.is_relative_to(p) for p in (ROOT, args.upstream.resolve()))
        ):
            parser.error("出力時は --upstream とともに、両リポジトリの外の新規パスを指定してください。")
    pin, version = versions()
    patches = sorted(SAMPLES.glob("*.patch"))
    check(
        [p.name[:4] for p in patches] == [f"{i:03}-" for i in range(1, 8)],
        "001 から 007 までのパッチを各 1 本用意してください。",
    )
    if args.upstream:
        with tempfile.TemporaryDirectory(prefix="gemini-verify-") as tmp:
            reproduce(args, Path(tmp), pin, version, patches, output)
    else:
        check_reverse(patches)
        print("正方向の全件照合には --upstream を指定してください。")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        sys.exit(f"検証失敗  {error}")
