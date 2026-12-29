"""Tiny:bit と共通の基本案内 3 件だけを PieCar のアセットへ反映する。"""
from io import BytesIO
from pathlib import Path
import re
import sys
import wave

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE / "raspi"), str(HERE.parent / "protocol")]
from piecar_stream import NOTICES
from robo_assets import pack_assets, read_assets


def 更新データ(原本, 既存):
    if not re.search(r"^let voiceRate = 11000$", 原本, re.M):
        raise ValueError("Tiny:bit の定型音声の周波数を確認してください")
    一覧 = read_assets(既存)
    for 番号, 名前 in enumerate(NOTICES, 1):
        波形 = re.findall(rf"^let voice{番号} = hex`([0-9a-f]+)` // {名前}。$", 原本, re.M)
        if len(波形) != 1:
            raise ValueError(f"音声が一致しません。{名前}")
        音 = bytes.fromhex(波形[0])
        if not 0 < len(音) <= 3 * 11000:
            raise ValueError(f"音声の長さを確認してください。{名前}")
        出力 = BytesIO()
        with wave.open(出力, "wb") as wav:
            wav.setparams((1, 1, 11000, 0, "NONE", ""))
            wav.writeframes(音)
        一覧[名前] = ("audio/wav", 出力.getvalue())
    return pack_assets(一覧)


if __name__ == "__main__":
    元 = HERE.parent / "tinybit/aidiy_tinybit/firmware/voice.ts"
    先 = HERE / "raspi/assets.json"
    既存 = 先.read_bytes()
    データ = 更新データ(元.read_text(encoding="utf-8"), 既存)
    if 既存 != データ:
        作成中 = 先.with_suffix(".json.tmp")
        with 作成中.open("xb") as ファイル:
            ファイル.write(データ)
        作成中.replace(先)
    print(f"基本案内 {len(NOTICES)} 件を照合しました。全アセット {len(データ)} バイト")
