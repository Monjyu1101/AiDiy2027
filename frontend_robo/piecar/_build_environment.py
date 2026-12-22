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


def run_build(entry, product, data_name, build_data, verify_data):
    import sd_image

    parser = argparse.ArgumentParser(description=f"{product} の起動用SDイメージを作成します。実機には書き込みません。")
    parser.add_argument("--aidiy", type=Path, default=Path.home() / ".aidiy", help="キャッシュと生成先の基準フォルダ")
    parser.add_argument("--fat32", action="store_true", help="OSなしの配布用FAT32だけを作成（起動不可）")
    parser.add_argument("--output", type=Path, help="旧形式の配布用FAT32の出力先（--fat32 を兼ねる）")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--replace", action="store_true", help="検証後に既存イメージを更新")
    group.add_argument("--check", action="store_true", help="既存イメージの照合のみ")
    args = parser.parse_args()
    aidiy = args.aidiy.absolute()
    try:
        if not (args.fat32 or args.output):
            sd_image.build(entry.resolve(), aidiy, product, check=args.check, replace=args.replace)
            return 0
        delegated = use_prepared_python(entry)
        if delegated is not None:
            return delegated
        output = args.output.absolute() if args.output else aidiy / "bin" / product / data_name
        if output.name.lower() in (name + ".img" for name in sd_image.PRODUCTS):
            parser.error("起動用のファイル名には FAT32 配布データを出力できません。")
        if args.check:
            verify_data(output)
        else:
            build_data(output, replace=args.replace)
        print(f"[OK] 配布用 FAT32（起動不可）: {output}\nSHA-256: {sd_image.digest(output)}")
        return 0
    except subprocess.CalledProcessError as exc:
        message = ((exc.stdout or b"") + (exc.stderr or b"")).decode("utf-8", "replace")[-1200:]
        parser.exit(1, f"Linux / WSL のビルドに失敗しました: {exc}\n{message}\n")
    except (OSError, ValueError, RuntimeError, ImportError) as exc:
        parser.exit(1, f"{product} のイメージ作成・照合に失敗しました: {exc}\n")
