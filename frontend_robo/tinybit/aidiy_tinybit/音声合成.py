"""Tiny:bit V2 用の短い音声。AiDiy の日本語男性音声を使用。"""
import base64
import asyncio
import contextlib
import json
import math
from pathlib import Path
import subprocess
import sys
import wave

ここ = Path(__file__).resolve().parent
周波数 = 4800
定型周波数 = 11000
案内話速 = 1.2
定型 = ("起動しました。", "接続しました。", "切断しました。", "おっと！")


def 合成(文字, 話速=1.05):
    import edge_tts
    async def 取得():
        発話 = edge_tts.Communicate(文字, "ja-JP-KeitaNeural", rate=f"{round((話速-1)*100):+d}%")
        return b"".join([片["data"] async for 片 in 発話.stream() if 片["type"] == "audio"])
    return asyncio.run(取得())


def 変換(入力, 形式, レート=周波数):
    from imageio_ffmpeg import get_ffmpeg_exe
    exe = get_ffmpeg_exe()
    if not exe:
        raise ValueError("FFmpeg が見つかりません。")
    # 音声だけを標準入力から読み、外部 URL や別ファイルは開かない。
    結果 = subprocess.run([
        exe, "-v", "error", "-protocol_whitelist", "pipe", "-f", 形式, "-i", "pipe:0",
        "-t", "4.5", "-vn", "-ac", "1", "-af", "highpass=f=320,treble=g=5:f=1600", "-ar", str(レート),
        "-f", "s16le", "pipe:1"
    ], input=入力, capture_output=True, timeout=10, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if 結果.returncode or not 結果.stdout:
        raise ValueError("音声を読み込めません。WAV または MP3 を選んでください。")
    波形 = memoryview(結果.stdout).cast("h")
    最大 = max(map(abs, 波形))
    if 最大 < 20:
        raise ValueError("音声が小さすぎます。")
    if len(波形) >= レート * 4.5:
        raise ValueError("音声が長すぎます。4 秒以内にしてください。")
    有音 = [i for i, x in enumerate(波形) if abs(x) > 最大 / 80]
    余白 = レート // 25
    波形 = 波形[max(0, 有音[0]-余白):有音[-1]+余白+1]
    if len(波形) > レート * 4:
        raise ValueError("音声が長すぎます。4 秒以内にしてください。")
    # 小型スピーカー向けに子音を強調し、小さい音を持ち上げる。ピークは飽和させない。
    return bytes(128 + round(126 * math.tanh(3.0 * x / 最大)) for x in 波形)


def 圧縮(波形):
    """差分を 2 ビットずつ上位から格納。基板の復号と同じ予測値を使う。"""
    出力 = bytearray()
    予測, 幅, 値 = 128, 1, 0
    for i, 音 in enumerate(波形 + bytes([128]) * (-len(波形) % 48)):
        差 = 音 - 予測
        大 = abs(差) > 2 * 幅
        値 = (値 << 2) | (2 if 差 < 0 else 0) | int(大)
        増減 = (3 if 大 else 1) * 幅
        予測 = min(255, max(0, 予測 + (-増減 if 差 < 0 else 増減)))
        幅 = min(32, 幅 + 幅 // 2 + 1) if 大 else max(1, 幅 * 3 // 4)
        if i % 4 == 3:
            出力.append(値)
            値 = 0
    return base64.b64encode(出力).decode("ascii")


def 定型音声(語):
    # 起動・接続・切断は AiDiy の Edge TTS の既定話速。再生レートは固定。
    return 変換(合成(語, 0.72 if 語 == "おっと！" else 案内話速), "mp3", 定型周波数)


def 定型作成():
    return 定型保存([定型音声(語) for 語 in 定型])


def 定型保存(全音):
    行 = [f"// 音声合成.py --生成 で作成。AiDiy Edge 男性 Keita / 案内 {案内話速} 倍 / 8 bit モノラル", f"let voiceRate = {定型周波数}"]
    for i, (語, 音) in enumerate(zip(定型, 全音, strict=True), 1):
        行.append(f"let voice{i} = hex`{音.hex()}` // {語}")
    (ここ / "firmware/voice.ts").write_text("\n".join(行) + "\n", encoding="utf-8", newline="\n")
    with wave.open(str(ここ / "男性音声サンプル.wav"), "wb") as f:
        f.setparams((1, 1, 定型周波数, 0, "NONE", ""))
        f.writeframes(bytes([128] * (定型周波数 // 2)).join(全音))
    return {"定型バイト数": dict(zip(定型, map(len, 全音)))}


def 準備(指定):
    if "ファイル" in 指定:
        p = Path(指定["ファイル"])
        形式 = p.suffix.lower()[1:]
        if 形式 not in ("mp3", "wav") or not p.is_file() or p.stat().st_size > 4_194_304:
            raise ValueError("4 MB 以内の MP3 か WAV ファイルを選んでください。")
        音 = 変換(p.read_bytes(), 形式)
    else:
        文字 = 指定["文章"].strip()
        if not 1 <= len(文字) <= 40:
            raise ValueError("1〜40 文字で入力してください。")
        音 = 変換(合成(文字), "mp3")
    return {"データ": 圧縮(音)}


if __name__ == "__main__":
    with contextlib.redirect_stdout(sys.stderr):
        try:
            結果 = 定型作成() if sys.argv[1:] == ["--生成"] else 準備(json.load(sys.stdin))
        except ValueError as e:
            結果 = {"エラー": str(e)}
        except Exception:
            結果 = {"エラー": "音声を作成できません。インターネット接続と AiDiy の音声設定を確認してください。"}
    print(json.dumps(結果, ensure_ascii=False))
    sys.exit(int("エラー" in 結果))
