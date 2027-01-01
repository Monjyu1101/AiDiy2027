"""開発用の機器名.py を 1 本の車体アプリへまとめる。選択元はローカルの定義だけ。"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT.parent), str(ROOT.parents[1] / "protocol")]
from parts_bundle import parts_source, read_source


def program_paths():
    """組み込みファイルの選択とビルド時の変更検出で共有する。"""
    robo = ROOT.parents[1]
    manifest = json.loads((ROOT / "runtime.json").read_text(encoding="utf-8"))
    groups = {
        ROOT: ("start-direct.py", "direct_program.py", "direct_runtime.py",
               "runtime.json", "direct-ip.sh", "pair-p2p.sh", *manifest["wifi"], *manifest["common"]),
        robo / "protocol": ("robo_assets.py", *manifest["protocol"]),
    }
    for folder, names in groups.items():
        for name in names:
            path = folder / name
            if path.is_symlink() or not path.is_file() or path.resolve().parent != folder:
                raise ValueError(f"配布ファイルを確認してください: {path.name}")
            yield path


def runtime_source(name, source):
    """program.cjs と同じ処理。起動部と資材はそのまま、Python の行番号は保つ。"""
    if name == "commands.json":
        return re.sub(r'"(?:\\.|[^"\\])*"|[ \t\r\n]+', lambda m: m[0] if m[0][0] == '"' else "", source)
    if not name.endswith(".py") or re.search(r"copyright|SPDX-|licen[cs]e|著作権|利用条件", source, re.I):
        return source
    lines = source.split("\n")
    runner = False
    indents = {}
    for i, line in enumerate(lines):
        if runner:
            runner = line != '""".encode("utf-8")'
            continue
        if line == 'RUNNER = """' and name in ("direct_modules.py", "direct_pilot.py"):
            runner = True
            continue
        if re.match(r" *[\t\f]", line):
            return source
        if line.endswith("\\") or (('"""' in line or "'''" in line) and not re.fullmatch(r' *"""[^"\\]*""" *', line)):
            return source  # 複数行文字列や継続行があり得る場合はファイル全体を保つ。
        if i >= 2 and re.match(r" *# [^!]", line):
            lines[i] = ""
        elif i >= 2 and "  # " in line:
            # 文字列やエスケープが手前にあれば一切触らない。
            code, _, comment = line.partition("  # ")
            if comment and not comment.startswith("!") and not re.search(r"""['"\\#]""", code):
                lines[i] = code.rstrip(" ")
        if lines[i].startswith(" "):
            indents[i] = len(lines[i]) - len(lines[i].lstrip(" "))
    # 行頭の深さの大小と同一性を保つ。文字列内や RUNNER の空白には触れない。
    widths = {w: n for n, w in enumerate(sorted(set(indents.values())), 1)}
    for i, width in indents.items():
        lines[i] = " " * widths[width] + lines[i][width:]
    return source if runner else "\n".join(lines)


def programs():
    """初回設定、カード更新、配布イメージの固定側は同じファイル一式を使う。"""
    from robo_assets import read_assets
    files = {"direct_app.py": build_application(monitor=True)}
    for path in program_paths():
        files[path.name] = path.read_bytes().replace(b"\r\n", b"\n")
    # 固定の起動部とアプリは変更しない。SD の標準版とライブ更新候補を同じバイト列にする。
    manifest = json.loads(files["runtime.json"])
    drivers = {}
    for names in manifest.values():
        for name in names:
            drivers[name] = runtime_source(name, files[name].decode("utf-8"))
            files[name] = drivers[name].encode("utf-8")
    if len(json.dumps(drivers, ensure_ascii=False, separators=(",", ":")).encode("utf-8")) > 512 * 1024:
        raise ValueError("車体の制御一式はライブ更新の上限 512 KiB までです")
    read_assets(files["assets.json"])
    return files


def build_application(*, monitor=True):
    source = parts_source(monitor=monitor) + b"\n" + read_source(ROOT / "direct_app.py")
    if not 0 < len(source) <= 32768:
        raise ValueError("車体アプリは32 KiBまでです")
    compile(source.decode("utf-8"), "direct_app.py", "exec")
    return source
