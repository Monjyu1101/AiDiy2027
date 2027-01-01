# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

"""同梱 Codex と本家のローカルタグを比較する。取得・展開・ファイル更新は行わない。"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tomllib

PROJECT = Path(__file__).resolve().parents[2]
WORKSPACE = PROJECT / "command_codex/codex-rs"
PREFIX = "command_codex/codex-rs/"
CARGO_CONFIG = ".cargo/config.toml"
CURRENT = "cc8ab2ea5654c15673ca3095fee461c88429a0c3"


def git(folder, *args, data=None):
    env = {name: os.environ[name] for name in (
        "SYSTEMROOT", "WINDIR", "COMSPEC", "PATH", "PATHEXT", "TEMP", "TMP"
    ) if name in os.environ}
    env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1",
               GIT_NO_LAZY_FETCH="1", GIT_NO_REPLACE_OBJECTS="1", GIT_OPTIONAL_LOCKS="0",
               GIT_ALLOW_PROTOCOL="file", GIT_TERMINAL_PROMPT="0")
    return subprocess.check_output(
        ["git", "-C", str(folder), "-c", "core.autocrlf=false", *args], input=data, env=env
    )


def source(repo, revision, path):
    return git(repo, "cat-file", "blob", f"{revision}:{path}")


def upstream(repo, version, *, expected=None):
    if not re.fullmatch(r"\d+\.\d+\.\d+(?:-[\w.-]+)?", version):
        raise ValueError(f"不正な版番号 {version}")
    tag = "rust-v" + version
    commit = git(repo, "rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}").decode().strip()
    if expected is not None and commit != expected:
        raise ValueError(f"{tag} のコミットが基準と異なります。期待値 {expected}、取得値 {commit}")
    entries = git(repo, "ls-tree", "-rz", commit, "--", "codex-rs", "LICENSE", "NOTICE", CARGO_CONFIG)
    files = {}
    for entry in entries.decode("utf-8").split("\0")[:-1]:
        fields, path = entry.split("\t", 1)
        mode, _, oid = fields.split()
        if mode == "120000" and path == "codex-rs/vendor/bubblewrap/LICENSE":
            if source(repo, commit, path) != b"COPYING":
                raise ValueError("bubblewrap のライセンス参照先が変更されています")
            oid = git(repo, "rev-parse", f"{commit}:codex-rs/vendor/bubblewrap/COPYING").decode().strip()
        elif mode not in ("100644", "100755"):
            raise ValueError(f"同梱方法を確認してください {mode} {path}")
        # 本家のルート設定は codex-rs 側へ統合するため、別の項目として比較する。
        name = "../" + path if path == CARGO_CONFIG else path.removeprefix("codex-rs/")
        if name in files:
            raise ValueError(f"同梱先が重複しています {name}")
        files[name] = oid
    print(tag, commit)
    return commit, files


def blob_id(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def local_files(original):
    mapping = PROJECT / "scripts/checks/codex_snapshot_renames.json"
    aliases = {}
    originals = set()
    for row in json.loads(mapping.read_text(encoding="utf-8")):
        old, new = (row[key].removeprefix(PREFIX) for key in ("old", "new"))
        if (not row["old"].startswith(PREFIX) or not row["new"].startswith(PREFIX)
                or old not in original or old in originals or new in aliases
                or not old.endswith(".snap") or not new.endswith(".snap")):
            raise ValueError(f"見本の対応を確認してください {old} → {new}")
        originals.add(old)
        aliases[new] = old
    paths = git(PROJECT, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", PREFIX)
    result = {}
    for path in paths.decode("utf-8").split("\0")[:-1]:
        file = PROJECT / path
        # 移植中はインデックスにだけ旧版の削除済みファイルが残る。
        # 現行タグに必要なファイルの不足は、後で差分の D として検出する。
        if not file.exists() and not file.is_symlink():
            continue
        if file.is_symlink() or not file.is_file():
            raise ValueError(f"通常ファイルが必要です {path}")
        name = path.removeprefix(PREFIX)
        name = aliases.pop(name, name)
        if name in result:
            raise ValueError(f"見本の名前が重複しています {name}")
        data = file.read_bytes()
        oid = blob_id(data)
        # Windows の作業ツリーの改行変換だけを差分から除く。
        if original.get(name) != oid and b"\0" not in data[:8000] and b"\r\n" in data:
            oid = blob_id(data.replace(b"\r\n", b"\n"))
        result[name] = oid
    if aliases:
        raise ValueError(f"短縮済みの見本がありません {next(iter(aliases))}")
    return result


def check_cargo(repo, commit, version):
    build = (WORKSPACE.parent / "_build.py").read_text(encoding="utf-8")
    if not re.search(rf'^DEFAULT_CLIENT_VERSION = "{re.escape(version)}"$', build, re.M):
        raise ValueError("_build.py の初期版とワークスペース版が一致しません")
    base = tomllib.loads(source(repo, commit, "codex-rs/Cargo.toml").decode())
    if base["workspace"]["package"]["version"] != version:
        raise ValueError("本家タグと Cargo.toml が一致しません")
    root = tomllib.loads(source(repo, commit, CARGO_CONFIG).decode())
    merged = tomllib.loads(source(repo, commit, "codex-rs/" + CARGO_CONFIG).decode())
    if set(root) != {"env"}:
        raise ValueError("本家ルートの Cargo 設定を確認してください")
    merged["env"] = {**root["env"], **merged.get("env", {})}
    if merged != tomllib.loads((WORKSPACE / CARGO_CONFIG).read_text(encoding="utf-8")):
        raise ValueError("統合後の Cargo 設定が一致しません")

    def packages(data):
        rows = tomllib.loads(data)["package"]
        external = {(p["name"], p["version"], p["source"]): p for p in rows if "source" in p}
        local = {p["name"]: p for p in rows if "source" not in p}
        if len(external) + len(local) != len(rows):
            raise ValueError("Cargo.lock のパッケージ名・版・取得元に重複があります")
        return external, local

    upstream_ext, upstream_local = packages(source(repo, commit, "codex-rs/Cargo.lock").decode())
    external, local = packages((WORKSPACE / "Cargo.lock").read_text(encoding="utf-8"))
    if external != upstream_ext:
        raise ValueError("Cargo.lock の外部依存が本家と一致しません")
    if local.keys() != upstream_local.keys() or any(p["version"] != version for p in local.values()):
        raise ValueError("Cargo.lock のローカルパッケージ名または版が一致しません")
    print(f"Cargo.lock 外部 {len(external)} 件一致、ローカル {len(local)} 件 {version}")
    for name, package in local.items():
        before = set(upstream_local[name].get("dependencies", []))
        after = set(package.get("dependencies", []))
        if before != after:
            print(f"  {name} 追加 {sorted(after - before)} 削除 {sorted(before - after)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, required=True, help="本家のローカル Git リポジトリ")
    parser.add_argument("--next-version", help="移植候補の版番号。現在の土台と両方のタグが必要")
    parser.add_argument("--list", action="store_true", help="差分のファイル名を本家名で表示")
    args = parser.parse_args()
    manifest = tomllib.loads((WORKSPACE / "Cargo.toml").read_text(encoding="utf-8"))
    version = manifest["workspace"]["package"]["version"]
    commit, base = upstream(args.upstream, version, expected=CURRENT)
    check_cargo(args.upstream, commit, version)
    local = local_files(base)
    local["../" + CARGO_CONFIG] = base["../" + CARGO_CONFIG]
    for name in ("LICENSE", "NOTICE", "vendor/bubblewrap/LICENSE", "vendor/bubblewrap/COPYING"):
        if name not in base or base[name] != local.get(name):
            raise ValueError(f"同梱ライセンスが一致しません {name}")

    def diff(other, label):
        added = other.keys() - base.keys()
        deleted = base.keys() - other.keys()
        changed = {p for p in base.keys() & other.keys() if other[p] != base[p]}
        print(f"{label} 変更 {len(changed)} 追加 {len(added)} 削除 {len(deleted)}")
        if args.list:
            for kind, paths in (("M", changed), ("A", added), ("D", deleted)):
                for path in sorted(paths):
                    print(kind, path)
        return changed | added | deleted

    custom = diff(local, "AiDiy")
    if base.keys() - local.keys():
        raise ValueError("本家のファイルが不足しています。--list で対象を確認してください")
    if args.next_version:
        _, target = upstream(args.upstream, args.next_version)
        overlap = custom & diff(target, "本家の更新")
        print(f"両方で変更 {len(overlap)} 件")
        if args.list:
            for path in sorted(overlap):
                print("*", path)


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as exc:
        raise SystemExit("Git から読み取れません。指定先と対象タグの取得状況を確認してください。") from exc
    except (OSError, ValueError) as exc:
        raise SystemExit(f"ソースの検査に失敗しました。{exc}") from exc
