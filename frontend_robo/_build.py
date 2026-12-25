"""Tiny:bit のHEXと PieCar の起動用SDイメージをビルドする。実機には書き込まない。"""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
from _robo_messages import ROBO_TITLE, error, header, info, ok, warn
from _robo_electron import _shared_setup
from esp32dsp.tools import build as build_esp32dsp
from _robo_targets import 対象引数, 対象確認, 選択処理, build_piecar, build_piecar_direct
from _setup import 専用か確認, 実行, モジュール, 環境, 製品


def build(反映=False):
    専用か確認()
    リモコン = 製品 / "aidiy_tinybit/remote"
    原本 = 製品 / "aidiy_tinybit/firmware"
    cli = モジュール / "pxt/cli.js"
    if not cli.is_file():
        raise ValueError("先に python _setup.py --target tinybit を実行してください。")
    作業 = 環境 / "project"
    作業.mkdir(exist_ok=True)
    if 作業.resolve() != 作業:
        raise ValueError("ビルド先のリンクを確認してください。")
    出力 = 作業 / "built/binary.hex"
    _shared_setup()
    from _build_reuse import BuildReuse
    inputs = (Path(__file__), *(原本 / name for name in ("main.ts", "voice.ts", "pxt.json")),
              製品 / "package.json", cli, モジュール / "pxt-microbit/package.json")
    inputs += tuple(Path(path).resolve() for tool in ("node", "npm") if (path := shutil.which(tool)))
    cache = BuildReuse(作業 / ".aidiy-build-hex.json", sources=inputs, outputs=(出力,))
    if not 反映 and cache.ready():
        warn("ソース変更無し、既存の HEX を再利用します。")
        return
    cache.begin()
    if 反映:
        # 通常ビルドでは自己テストを実行しない。配布用の更新時だけ検証し、失敗時だけ出力を表示する。
        try:
            実行("node", "--test", "test.cjs", cwd=リモコン, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        except subprocess.CalledProcessError as exc:
            if exc.output:
                error(exc.output.decode("utf-8", errors="replace").rstrip())
            raise ValueError("Tiny:bit の自己テストに失敗したため、配布用 HEX は更新しません。") from exc
    for name in ("main.ts", "voice.ts", "pxt.json"):
        shutil.copyfile(原本 / name, 作業 / name)
    出力.unlink(missing_ok=True)
    # MakeCode は node:http / node:https を使用する。既存プロキシを PXT 子プロセスだけで有効にする。
    pxt_env = dict(os.environ)
    pxt_env.setdefault("NODE_USE_ENV_PROXY", "1")
    実行("node", cli, "install", cwd=作業, env=pxt_env)
    実行("node", cli, "build", cwd=作業, env={**pxt_env, "PXT_COMPILE_SWITCHES": "csv-mbcodal"})
    # 配布用の複合版は OS にかかわらず既存の CRLF 形式で照合・保存する。
    内容 = 出力.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
    if not 内容.startswith(b":") or b":00000001FF" not in 内容 or len(内容) < 100000:
        raise ValueError("有効な .hex を確認できません。")
    照合値 = hashlib.sha256(内容).hexdigest()
    ok(f"HEX を生成しました: {出力}")
    info(f"SHA-256: {照合値}")
    if 反映:
        転送用 = 原本 / "tinybit-plus-ble.hex"
        作成中 = 転送用.with_suffix(".hex.tmp")
        作成中.write_bytes(内容)
        作成中.replace(転送用)
        転送用.with_suffix(".sha256").write_text(照合値 + "\n", encoding="utf-8")
        ok("転送用の複合版を更新しました。実機への書き込みは行っていません。")
    else:
        info("転送用に採用する場合だけ python _build.py --apply を実行してください。")
    cache.save()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    parser.add_argument("--apply", action="store_true", help="Tiny:bit の転送用HEXと照合値を更新")
    parser.add_argument("--replace-piecar", action="store_true", help="変更がなくても piecar_bt.img を再作成")
    parser.add_argument("--replace-piecar-direct", action="store_true", help="変更がなくても piecar_direct.img を再作成")
    args = parser.parse_args()
    requested = tuple(name for active,name in ((args.apply,"tinybit"),
        (args.replace_piecar,"piecar-bt"),(args.replace_piecar_direct,"piecar-direct")) if active)
    target = args.target or ("all" if args.auto else requested[0] if len(requested)==1 else requested or None)
    allowed = {"tinybit","piecar-bt","piecar-direct","esp32dsp"} if target=="all" else (
        {"piecar-bt","piecar-direct"} if target=="piecar" else {target} if isinstance(target,str) else set(target or ()))
    if requested and not set(requested).issubset(allowed):
        parser.error("上書き指定と --target の対象が一致しません。")
    header(f"{ROBO_TITLE} ビルド")
    if target is None:
        target = 対象確認("ビルド", default="a")
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    try:
        選択処理(target, lambda: build(args.apply), lambda: build_piecar(args.replace_piecar), lambda: build_piecar_direct(args.replace_piecar_direct),
             lambda: build_esp32dsp(optional=target == "all"), operation="ビルド")
    except ValueError as 例外:
        error("Robo ビルド結果: 失敗した製品")
        for failure in str(例外).splitlines():
            error(failure)
        sys.exit(1)
    ok("Robo ビルドが完了しました。")
