"""BT の固定部品と Wi-Fi の工場版・PC 署名版は、同じ 6 ファイルから組み立てる。"""
import json
from pathlib import Path

COMMON = Path(__file__).resolve().parent / "raspi"


def read_source(path):
    if not path.is_file() or path.is_symlink():
        raise ValueError(f"部品の配置を確認してください: {path.name}")
    return path.read_bytes().replace(b"\r\n", b"\n")


def part_paths():
    names = json.loads(read_source(COMMON / "commands.json").decode("utf-8"))
    folder = COMMON / "機器"
    if folder.is_symlink() or set(names) != {p.stem for p in folder.glob("*.py")}:
        raise ValueError("機器名と命令定義が一致しません")
    for name in names:
        if not name.isidentifier():
            raise ValueError("機器のファイル名が不正です")
        yield folder / f"{name}.py"


def parts_source(*, monitor=True):
    parts = [read_source(COMMON / "piecar_monitor.py")] if monitor else []
    for path in part_paths():
        parts.append(f"# {path.name}\n".encode() + read_source(path))
    source = b"\n".join(parts)
    compile(source, "piecar_parts.py", "exec")
    return source
