# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""Xビデオ配布版の台本、資料、目次と素材を照合する。外部接続・音声生成は行わない。"""

import json
import re
import struct
import sys
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

WEB = Path(__file__).resolve().parents[1]
VIDEOS = WEB / "public" / "Xビデオ"


def read(path):
    return path.read_text(encoding="utf-8-sig")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def timestamp(seconds):
    mins, secs = divmod(int(seconds + 0.5), 60)
    return f"{mins:02}:{secs:02}"


def check_guide(folder, guide, scenes, modes):
    """目次の表示時刻とリンク先を照合する。本文中の章への誘導リンクも許容する。"""
    found = set()
    for label, href in re.findall(r"\[([^\]]+)\]\(([^)\n]+)\)", guide):
        link = urlsplit(href)
        if link.scheme or not link.path:
            continue
        require((folder / unquote(link.path)).is_file(), f"資料リンク切れ {href}")
        query = parse_qs(link.query)
        if "scene" not in query:
            continue
        n = int(query["scene"][0])
        require(1 <= n <= len(scenes), f"場面の範囲外 {href}")
        mode = "" if modes == ("",) else query.get("mode", query.get("auto", ["short"]))[0]
        require(mode in modes, f"不明な再生モード {href}")
        found.add((n, mode))
        stamp = re.search(r"\d+:\d\d", label)
        if stamp:
            field = f"{mode}_start_sec" if mode else "start_sec"
            require(stamp[0] == timestamp(scenes[n - 1][field]), f"目次の時刻が不一致 {label} {href}")
    require(len(found) == len(scenes) * len(modes), "目次のリンクに不足があります")


def check_work(folder):
    script = read(folder / "scenario.js").strip()
    require(script.startswith("window.SCENARIO ="), "scenario.js の形式")
    data = json.loads(script.split("=", 1)[1].strip().removesuffix(";"))
    require(data["project_name"] == folder.name, "作品名とフォルダー名が不一致")
    mirror = folder / "scenario.json"
    if mirror.exists():
        require(json.loads(read(mirror)) == data, "scenario.json が台本と不一致")
    policy = data["assets_policy"]
    html = read(folder / "index.html")
    require(policy["audio_mode"] == "tts" and "audio_mode" in html, "再生時TTSの設定がありません")
    require(re.search(r"save_file\s*:\s*false\b", html), "音声の自動保存が有効です")
    duo = data["version"] == "duo-v2"
    modes = ("",) if duo else ("short", "long")
    for key in (("tts_female", "tts_male") if duo else ("tts_provider",)):
        require(re.fullmatch(r"[^:]+:[^:]+", policy[key]), f"{key} の設定が不正です")
    for key in (("male_avatar", "female_avatar") if duo else ("avatar",)):
        require((folder / policy[key]).is_file(), f"アバターがありません {policy[key]}")
    scenes = data["scenes"]
    guide = read(folder / (folder.name + ".md"))
    guide_text = "".join(guide.split())
    check_guide(folder, guide, scenes, modes)
    for source in data.get("source_documents", []):
        if isinstance(source, dict):
            require(source["url"] in guide, f"資料に出典がありません {source['url']}")
        else:
            require((WEB.parent / source).is_file(), f"出典ファイルなし {source}")
    elapsed = dict.fromkeys(modes, 0.0)
    pictures, audio = set(), []
    for n, scene in enumerate(scenes):
        sid = scene["id"]
        page = read(folder / (sid + ".html"))
        require(re.search(rf"window\._SCENE_INDEX\s*=\s*{n}\s*;", page), f"{sid} の表示順")
        if "../_common/aidiy_scene.js" in page:
            base = VIDEOS / "_common" if policy.get("shared_scene_assets") else folder
            for name in ("scene.css", "scene_core.js"):
                require((base / name).is_file(), f"{sid} の描画ファイルなし {base / name}")
        pictures.add(scene["image"])
        if "detail" in scene:
            pictures.add(scene["detail"]["image"])
        for mode in modes:
            prefix = mode + "_" if mode else ""
            require(abs(scene[prefix + "start_sec"] - elapsed[mode]) < 0.01,
                    f"{sid} {mode} の開始時刻が累積時間と不一致")
            duration = scene[prefix + "duration_sec"]
            require(duration > 0, f"{sid} {mode} の尺が不正です")
            elapsed[mode] += duration
            if not duo:
                text = scene[prefix + "narration"].strip()
                require(text and ("long_captions" not in scene or "".join(text.split()) in guide_text),
                        f"{sid} {mode} の原稿")
                audio.append(scene[prefix + "audio"])
        if duo:
            parts = scene["dialogue"]
            require(abs(sum(t["duration_sec"] for t in parts) - scene["duration_sec"]) < 0.01,
                    f"{sid} の発話時間が不一致")
            for turn in parts:
                speaker = {"female": "女性", "male": "男性"}[turn["speaker"]]
                text = turn["naration_text"].strip()
                require(text and turn["telop_text"].strip() and f"- {speaker}　{text}" in guide,
                        f"{sid} の話者・原稿・字幕を確認してください")
                audio.append(turn["audio"])
            for item in scene.get("factual_bullets", []):
                require(not re.search(r"　\d+　\d{3}円", item), f"{sid} の金額に区切り文字が混入 {item}")
    for mode in modes:
        key = "total_" + (mode + "_" if mode else "") + "duration_sec"
        require(abs(elapsed[mode] - data[key]) < 0.01, f"{key} の合計が不一致")
    require(len(set(audio)) == len(audio) and all(audio), "再生成する音声のパスが空または重複")
    for ref in pictures:
        with (folder / ref).open("rb") as stream:
            header = stream.read(24)
        width, height = struct.unpack(">II", header[16:24])
        require(header.startswith(b"\x89PNG\r\n\x1a\n") and width > height > 0, f"横長PNGではありません {ref}")
    return len(scenes), len(audio), len(pictures)


def main():
    paths = {f.parent.name for f in VIDEOS.glob("*/index.html")}
    require(paths, "作品がありません")
    for entry in (WEB / "src/components/Xビデオ.vue", WEB / "src/router/index.ts"):
        names = set(re.findall(r"Xビデオ/([^/\"'`]+)/index\.html", read(entry)))
        require(names == paths, f"{entry.name} と作品フォルダーの差分 {names ^ paths}")
    require(not any(VIDEOS.rglob("*.mp3")), "配布先に MP3 が残っています")
    count = 0
    for name in sorted(paths):
        try:
            scenes, voices, images = check_work(VIDEOS / name)
            print(f"[OK] {name}　{scenes}場面　{voices}発話　{images}画像")
        except (KeyError, IndexError, ValueError, OSError, TypeError, struct.error) as exc:
            count += 1
            print(f"[NG] {name}　{exc}")
    return int(count > 0)


if __name__ == "__main__":
    sys.exit(main())
