"""準備済みの共通 Electron を再利用し、Wi-Fi Direct 版ランチャーだけを登録する。"""
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from _robo_launcher import install

if __name__ == "__main__":
    if sys.platform != "win32":
        raise SystemExit("PC用のランチャー登録は Windows 専用です。")
    try:
        install(HERE, "aidiy_piecar_direct")
    except (OSError, ValueError, subprocess.CalledProcessError) as e:
        raise SystemExit(f"先に frontend_robo/_setup.py --target piecar で共通 Electron を準備してください: {e}")
