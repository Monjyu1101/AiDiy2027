"""Tiny:bit の HEX、PieCar の起動用 SD イメージ、esp32dsp のファームウェアをビルドする。実機には書き込まない。"""
import argparse
import sys

sys.dont_write_bytecode = True
from desktop import cli
from desktop.cli import ROBO_TITLE, error, header, info, ok, 対象引数, 対象確認, 対象一覧


def ビルド実行(target, *, apply=False, replace_piecar=False):
    """セットアップと単独ビルドで、確認済みの対象を同じ手順で処理する。"""
    try:
        cli.選択処理(
            target, "build", tinybit={"反映": apply}, piecar={"replace": replace_piecar},
            esp32dsp={"optional": target == "all"},
        )
    except ValueError as 例外:
        error("Robo ビルド結果: 失敗した製品")
        for failure in str(例外).splitlines():
            error(failure)
        return False
    ok("Robo ビルドが完了しました。")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    対象引数(parser)
    parser.add_argument("--apply", action="store_true", help="Tiny:bit の転送用HEXと照合値を更新")
    parser.add_argument("--replace-piecar", action="store_true", help="変更がなくても piecar.img を再作成")
    args = parser.parse_args()
    overrides = ((args.apply, "tinybit"), (args.replace_piecar, "piecar"))
    requested = tuple(name for active, name in overrides if active)
    target = args.target or ("all" if args.auto else None)
    if target is None and requested:
        target = requested[0] if len(requested) == 1 else requested
    if requested and not set(requested).issubset(対象一覧(target)):
        parser.error("上書き指定と --target の対象が一致しません。")
    header(f"{ROBO_TITLE} ビルド")
    if target is None:
        target = 対象確認("ビルド", default="a")
    if target is None:
        info("対象が選択されていないため、何も実行しません。")
        sys.exit(0)
    if not ビルド実行(target, apply=args.apply, replace_piecar=args.replace_piecar):
        sys.exit(1)
