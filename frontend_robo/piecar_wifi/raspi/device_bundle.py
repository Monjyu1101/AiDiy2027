"""開発用の機器名.py を 1 本の車体アプリへまとめる。選択元はローカルの定義だけ。"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parents[1] / "piecar"))
from parts_bundle import parts_source, read_source


def program_paths():
    """組み込みファイルの選択とビルド時の変更検出で共有する。"""
    robo = ROOT.parents[1]
    groups = {
        ROOT: ("serve.py", "start-direct.py", "direct_radio.py", "direct_program.py",
               "direct_methods.py", "direct_modules.py", "direct-ip.sh", "pair-p2p.sh"),
        robo / "protocol": ("robo_protocol.py", "robo_modules.py", "robo_log.py"),
        robo / "piecar/raspi": ("piecar_control.py", "piecar_motor.py", "piecar_sensors.py", "piecar_lcd.py",
                                "piecar_monitor.py", "commands.json", "piecar_devices.py", "piecar_history.py"),
    }
    for folder, names in groups.items():
        for name in names:
            path = folder / name
            if path.is_symlink() or not path.is_file() or path.resolve().parent != folder:
                raise ValueError(f"配布ファイルを確認してください: {path.name}")
            yield path


def programs():
    """初回設定、カード更新、配布イメージの固定側は同じファイル一式を使う。"""
    files = {"direct_app.py": build_application(monitor=True)}
    for path in program_paths():
        files[path.name] = path.read_bytes().replace(b"\r\n", b"\n")
    return files


def build_application(*, monitor=True):
    source = parts_source(monitor=monitor) + b"\n" + read_source(ROOT / "direct_app.py")
    if not 0 < len(source) <= 32768:
        raise ValueError("車体アプリは32 KiBまでです")
    compile(source.decode("utf-8"), "direct_app.py", "exec")
    return source
