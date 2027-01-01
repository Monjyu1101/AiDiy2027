# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""AiDiy と本家の再移植パッチ例を一時コピーで往復検査する。取得や実ファイルへの適用は行わない。"""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "aidiy"))
from check_source import CURRENT, PROJECT, git, source, upstream

PREVIOUS = "58a34cdec07973026e933ce8ee6d436df11d22b9"
SAMPLES = (
    "003-startup-japanese-paste-0.180.0.patch",
    "004-ctrl-enter-0.180.0.patch",
    "005-right-click-paste-0.180.0.patch",
    "006-remote-auth-token-env-0.180.0.patch",
)


def check(name, read, *, reverse=False, compare=None, verify_index=False):
    patch = (HERE / name).read_bytes().replace(b"\r\n", b"\n")
    with tempfile.TemporaryDirectory(prefix="codex-patch-") as directory:
        temp = Path(directory)
        git(temp, "init", "--quiet")
        stats = git(temp, "apply", "--numstat", "-z", "-", data=patch)
        paths = [row.split("\t", 2)[2] for row in stats.decode("utf-8").split("\0") if row]
        if not paths or len(set(paths)) != len(paths):
            raise ValueError(f"{name} の対象ファイルが空または重複しています")
        before = {}
        for path in paths:
            if not re.fullmatch(r"command_codex/codex-rs/[\w. /-]+", path) or ".." in path.split("/"):
                raise ValueError(f"対象外のパス {path}")
            target = temp / path
            target.parent.mkdir(parents=True, exist_ok=True)
            before[path] = read(path).replace(b"\r\n", b"\n")
            target.write_bytes(before[path])

        def apply(backwards):
            args = ["apply", "--whitespace=error-all"]
            if backwards:
                args.append("--reverse")
            git(temp, *args, "--check", "-", data=patch)
            git(temp, *args, "-", data=patch)

        apply(reverse)
        after = {p: (temp / p).read_bytes() for p in paths}
        if verify_index:
            indices = re.findall(rb"^index ([0-9a-f]{40})\.\.([0-9a-f]{40}) 100644$", patch, re.M)
            actual = [(git(temp, "hash-object", "--stdin", data=before[p]).strip(),
                       git(temp, "hash-object", "--stdin", data=after[p]).strip()) for p in paths]
            if indices != actual:
                raise ValueError(f"{name} の適用前後の Git オブジェクト ID が一致しません")
        for path in paths:
            if before[path] == after[path] or (compare and compare(path) != after[path]):
                raise ValueError(f"{name} の適用結果が不正です {path}")
        apply(not reverse)
        if any((temp / p).read_bytes() != before[p] for p in paths):
            raise ValueError(f"{name} を戻しても元の内容と一致しません")
        print(f"OK  {name}  {len(paths)} ファイル  {'逆→正' if reverse else '正→逆'}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, help="対象タグの Git オブジェクトがある本家のローカルリポジトリ")
    parser.add_argument("--history", action="store_true", help="旧版の 001・002 も確認する（--upstream が必要）")
    parser.add_argument("--next-version", help="移植候補のタグでも現行4本を試す（--upstream が必要）")
    args = parser.parse_args()
    if (args.history or args.next_version) and not args.upstream:
        parser.error("--history・--next-version には --upstream が必要です")

    mapping = PROJECT / "scripts/checks/codex_snapshot_renames.json"
    aliases = {row["old"]: row["new"] for row in json.loads(mapping.read_text(encoding="utf-8"))}
    for name in SAMPLES:
        check(name, lambda p: (PROJECT / aliases.get(p, p)).read_bytes(), reverse=True)
        if args.upstream:
            check(name, lambda p: source(args.upstream, CURRENT, p.removeprefix("command_codex/")),
                  verify_index=True)
    if args.history:
        check("001-multiline-paste.patch",
              lambda p: source(PROJECT, "777aee6ff4e247706676b0725ea642a29a88aef2", p),
              compare=lambda p: source(PROJECT, "fe14e5a9d1bddff46e0b2298fd9cc6c7e7ce9130", p),
              verify_index=True)
        name = "002-startup-japanese-paste-0.177.3.patch"
        check(name, lambda p: source(args.upstream, PREVIOUS, p.removeprefix("command_codex/")))
        check(name, lambda p: source(PROJECT, "2d04c77dd5076e78506508f6b0845d3601ccf33d", p),
              reverse=True)

    if args.next_version:
        print(f"移植候補 {args.next_version} の一時コピーに適用して復元します", flush=True)
        commit, _ = upstream(args.upstream, args.next_version)
        failures = []
        for name in SAMPLES:
            try:
                check(name, lambda p: source(args.upstream, commit, p.removeprefix("command_codex/")))
            except (subprocess.CalledProcessError, ValueError) as exc:
                # 版をまたぐと一部だけが適用できない場合もある。残りの例も最後まで調べる。
                reason = "対象ファイルの取得・適用・復元を確認してください" if isinstance(exc, subprocess.CalledProcessError) else str(exc)
                print(f"要確認  {name}  {reason}", file=sys.stderr)
                failures.append(name)
        if failures:
            raise SystemExit(f"{args.next_version} で確認が必要な例 {len(failures)} 件  {', '.join(failures)}")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        raise SystemExit("Git による検査に失敗しました。対象の履歴とパッチの基準を確認してください。") from exc
    except (OSError, ValueError) as exc:
        raise SystemExit(f"パッチの検査に失敗しました。{exc}") from exc
