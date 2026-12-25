"""開発用の機器名.py を 1 本の車体アプリへまとめる。選択元はローカルの定義だけ。"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def program_paths():
    """組み込みファイルの選択とビルド時の変更検出で共有する。"""
    robo = ROOT.parents[1]
    groups = {
        ROOT: ("serve.py", "start-direct.py", "direct_radio.py", "direct_program.py",
               "direct_methods.py", "direct_modules.py", "commands.json", "direct-ip.sh", "pair-p2p.sh"),
        robo / "protocol": ("robo_protocol.py", "robo_modules.py"),
        robo / "piecar/raspi": ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py", "piecar_lcd.py"),
    }
    for folder, names in groups.items():
        for name in names:
            path = folder / name
            if path.is_symlink() or not path.is_file() or path.resolve().parent != folder:
                raise ValueError(f"配布ファイルを確認してください: {path.name}")
            yield path


def programs():
    """初回設定、カード更新、配布イメージの固定側は同じファイル一式を使う。"""
    files = {"direct_app.py": build_application()}
    for path in program_paths():
        files[path.name] = path.read_bytes().replace(b"\r\n", b"\n")
    return files


def build_application(*, monitor=False):
    def read(path):
        if not path.is_file() or path.is_symlink():
            raise ValueError(f"車体アプリの配置を確認してください: {path.name}")
        return path.read_bytes().replace(b"\r\n", b"\n")

    parts = []
    if monitor:
        parts.append(read(ROOT.parents[1] / "piecar/raspi/piecar_monitor.py"))
    names = json.loads(read(ROOT / "commands.json").decode("utf-8"))
    folder = ROOT / "機器"
    if folder.is_symlink() or {p.stem for p in folder.glob("*.py")} != set(names):
        raise ValueError("機器名と命令定義が一致しません")
    for name in names:
        if not name.isidentifier():
            raise ValueError("機器のファイル名が不正です")
        parts.append(f"# {name}.py\n".encode() + read(folder / f"{name}.py"))
    parts.append(read(ROOT / "direct_app.py"))
    source = b"\n".join(parts)
    if not 0 < len(source) <= 32768:
        raise ValueError("車体アプリは32 KiBまでです")
    compile(source.decode("utf-8"), "direct_app.py", "exec")
    return source
