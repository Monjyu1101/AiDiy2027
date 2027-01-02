"""各版の _build.py に共通のオプションと専用 Python の選択。"""
import argparse
import os
from pathlib import Path
import subprocess
import sys

def use_prepared_python(entry):
    python = entry.resolve().parent / ".piecar" / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if python.is_file() and Path(sys.executable).absolute() != python.absolute():
        return subprocess.call([str(python), "-B", "-X", "utf8", str(entry.resolve()), *sys.argv[1:]])
    return None


def child_output(exc):
    parts = []
    for data in (exc.stdout, exc.stderr):
        if not data:
            continue
        if isinstance(data, bytes):
            # wsl.exe 自体のエラーは UTF-16 の場合がある。Linux 側ツールは UTF-8。
            if data.startswith((b"\xff\xfe", b"\xfe\xff")):
                data = data.decode("utf-16", "replace")
            elif len(data) % 2 == 0 and b"\x00" in data:
                data = data.decode("utf-16-le", "replace")
            else:
                data = data.decode("utf-8", "replace")
        parts.append(data.strip())
    return "\n".join(parts)[-1200:]


def run_build(entry, product, data_name, build_data, verify_data):
    import sd_image

    parser = argparse.ArgumentParser(description=f"{product} の起動用SDイメージを作成します。"
                                     "ソースと生成物に変更がなければ再利用します。実機には書き込みません。")
    parser.add_argument("--aidiy", type=Path, default=Path.home() / ".aidiy", help="キャッシュと生成先の基準フォルダ")
    # 共通ビルドの子プロセスと WSL はイメージ作成だけを担当し、PC の認証情報に触れない。
    parser.add_argument("--image-only", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--fat32", action="store_true", help="OSなしの配布用FAT32だけを作成（起動不可）")
    parser.add_argument("--output", type=Path, help="--fat32 で生成する配布イメージの出力先")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--replace", action="store_true", help="変更がなくても作り直し、検証後に置換")
    group.add_argument("--check", action="store_true", help="既存イメージを全体照合するだけで、作成・更新しない")
    args = parser.parse_args()
    if args.output and not args.fat32:
        parser.error("--output は配布用の --fat32 と一緒に指定してください。")
    aidiy = args.aidiy.absolute()
    output = args.output.absolute() if args.output else aidiy / "bin" / product / data_name
    if args.fat32 and output.name.lower() in (name + ".img" for name in sd_image.PRODUCTS):
        parser.error("起動用のファイル名には FAT32 配布データを出力できません。")
    replace = args.replace or (not args.check and os.environ.get("AIDIY_FORCE_BUILD") == "1")
    try:
        if args.fat32:
            delegated = use_prepared_python(entry)
            if delegated is not None:
                return delegated
        if not args.check and not args.image_only:
            from pc_auth import prepare_project
            print("[OK] " + prepare_project(entry.resolve().parent), flush=True)
        if not args.fat32:
            sd_image.build(entry.resolve(), aidiy, product, check=args.check, replace=replace)
            return 0
        if args.check:
            verify_data(output)
        elif not args.output and not replace and output.is_file() and not output.is_symlink():
            # 配布用は小さいので、収録ファイルを作成元と直接比較できる。
            try:
                verify_data(output)
            except ValueError:
                build_data(output, replace=True)
            else:
                print("[OK] 配布内容に変更がないため既存の FAT32 を再利用します。")
        else:
            build_data(output, replace=replace)
        print(f"[OK] 配布用 FAT32（起動不可）: {output}\nSHA-256: {sd_image.digest(output)}")
        return 0
    except subprocess.CalledProcessError as exc:
        message = child_output(exc)
        cmd = exc.cmd[0] if isinstance(exc.cmd, (tuple, list)) else exc.cmd
        if Path(cmd).name.lower() == "wsl.exe":
            message += "\nWSL の既定ディストリビューションが起動し、python3 が使えるか確認してください。"
        parser.exit(1, f"{product}: Linux / WSL のビルドに失敗しました（終了コード {exc.returncode}）。\n{message}\n")
    except (OSError, ValueError, RuntimeError, ImportError) as exc:
        parser.exit(1, f"{product} のイメージ作成・照合に失敗しました: {exc}\n")
