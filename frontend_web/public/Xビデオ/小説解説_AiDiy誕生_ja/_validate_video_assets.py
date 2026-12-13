# -*- coding: utf-8 -*-
"""「小説解説_AiDiy誕生_ja」動画素材一式の最終検証。"""

from __future__ import annotations

import ast
import json
import math
import re
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image


PROJECT_NAME = "小説解説_AiDiy誕生_ja"
BASE_DIR = Path(__file__).resolve().parent
SCENARIO_PATH = BASE_DIR / "scenario.js"
SCENARIO_JSON_PATH = BASE_DIR / "scenario.json"
TELOP_PATH = BASE_DIR / "telop_timing.json"
INDEX_PATH = BASE_DIR / "index.html"
ASSETS_PATH = BASE_DIR / "assets.json"
AUDIO_GENERATOR_PATH = BASE_DIR / "_gen_audio.py"
IMAGE_GENERATOR_PATH = BASE_DIR / "_gen_scene_images.py"
MODES = ("short", "long")
DURATION_TOLERANCE = 0.15


def read_utf8(path: Path) -> str:
    return path.read_text(encoding="utf-8-sig")


def load_json(path: Path) -> dict:
    data = json.loads(read_utf8(path))
    if not isinstance(data, dict):
        raise ValueError("ルートがオブジェクトではありません")
    return data


def load_scenario(content: str) -> dict:
    prefix = "window.SCENARIO ="
    stripped = content.lstrip()
    if not stripped.startswith(prefix):
        raise ValueError("window.SCENARIO 代入形式ではありません")
    data = json.loads(stripped[len(prefix) :].strip().removesuffix(";").strip())
    if not isinstance(data, dict):
        raise ValueError("シナリオのルートがオブジェクトではありません")
    return data


def png_size(path: Path) -> tuple[int, int]:
    with Image.open(path) as image:
        if image.format != "PNG":
            raise ValueError("PNG 形式ではありません")
        width, height = image.size
        image.verify()
    # verify() はデコード前の整合性検査なので、再度開いて末尾まで展開する。
    with Image.open(path) as image:
        image.load()
    return width, height


def mp3_has_header(path: Path) -> bool:
    with path.open("rb") as stream:
        header = stream.read(10)
    return header.startswith(b"ID3") or (
        len(header) >= 2 and header[0] == 0xFF and (header[1] & 0xE0) == 0xE0
    )


def contains_japanese(value: object) -> bool:
    return bool(re.search(r"[\u3040-\u30ff\u3400-\u9fff]", str(value or "")))


def is_number(value: object) -> bool:
    return type(value) in (int, float) and math.isfinite(value)


def find_ffprobe() -> str | None:
    root = Path.home() / ".aidiy" / "bin" / "ffmpeg"
    for folder in (root, root / "bin"):
        path = folder / ("ffprobe.exe" if sys.platform == "win32" else "ffprobe")
        if path.is_file():
            return str(path)
    return shutil.which("ffprobe")


def measure_mp3(ffprobe: str, path: Path) -> float:
    if path.stat().st_size <= 500 or not mp3_has_header(path):
        raise ValueError("サイズまたは MP3 ヘッダーが不正")
    probe = subprocess.run(
        [ffprobe, "-v", "error", "-select_streams", "a:0", "-show_entries",
         "stream=codec_name:format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30,
    )
    if probe.returncode or probe.stderr.strip():
        raise ValueError(probe.stderr.strip() or f"ffprobe 終了コード {probe.returncode}")
    data = json.loads(probe.stdout)
    if not any(stream.get("codec_name") == "mp3" for stream in data.get("streams", [])):
        raise ValueError("MP3 音声ストリームなし")
    duration = float(data.get("format", {}).get("duration", 0))
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("再生時間を取得できません")
    return duration


def check_telop(text: str, anchors: object, duration: float | None) -> str:
    """_common/novel_telop_timing.js の groups() と同じ単位で、場面内の秒数を検査する。"""
    sentences = re.findall(r"[^。！？!?]+[。！？!?]?", text.replace('""', "").strip())
    count = sum(bool(sentence.strip()) for sentence in sentences)
    if not isinstance(anchors, list):
        return "字幕時刻の配列なし"
    if not count or len(anchors) != count:
        return f"台本 {count} 文 / 字幕 {len(anchors)} 件"
    previous_end = 0.0
    for number, pair in enumerate(anchors, 1):
        if not isinstance(pair, list) or len(pair) != 2 or not all(map(is_number, pair)):
            return f"{number} 文目の [開始秒, 終了秒] が不正"
        start, end = pair
        if start < previous_end or end <= start:
            return f"{number} 文目の時刻が逆転または重複 {pair}"
        if duration is not None and (start >= duration or end > duration + DURATION_TOLERANCE):
            return f"{number} 文目 {pair} が音声尺 {duration:.3f} 秒を超過"
        previous_end = end
    return ""


def compare_sets(expected: set[str], actual: set[str]) -> list[str]:
    errors = []
    if expected - actual:
        errors.append("不足 " + ", ".join(sorted(expected - actual)))
    if actual - expected:
        errors.append("余分 " + ", ".join(sorted(actual - expected)))
    return errors


def local_references(content: str) -> set[str]:
    # JS から追加される link / script の相対 URL の起点も、その JS を呼ぶ HTML。
    references = re.findall(r'''(?:src|href)\s*=\s*["']([^"'#?]+)''', content)
    return {ref for ref in references if not ref.startswith(("http:", "https:", "data:", "//"))}


def has_scenario_script(content: str) -> bool:
    return any(BASE_DIR / ref == SCENARIO_PATH for ref in local_references(content))


def main() -> int:
    if sys.platform == "win32":
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    results: list[tuple[str, bool, str]] = []

    def check(label: str, condition: bool, detail: str) -> None:
        results.append((label, bool(condition), detail))

    def report(label: str, errors: list[str], success: str) -> None:
        detail = " / ".join(errors[:8])
        if len(errors) > 8:
            detail += f" ほか {len(errors) - 8} 件"
        check(label, not errors, detail if errors else success)

    try:
        scenario = load_scenario(read_utf8(SCENARIO_PATH))
        scenes = scenario.get("scenes")
        if not isinstance(scenes, list) or len(scenes) < 2:
            raise ValueError("scenes に冒頭と終章を含む場面の配列が必要です")
        for index, scene in enumerate(scenes):
            expected = "scene_999" if index == len(scenes) - 1 else f"scene_{index:03d}"
            actual = scene.get("id") if isinstance(scene, dict) else None
            if actual == "scene_999" and index != len(scenes) - 1:
                raise ValueError(f"scenes[{index}].id が scene_999 です。終章にのみ指定できます")
            if actual != expected:
                raise ValueError(f"scenes[{index}].id が {actual!r} です。期待値は {expected} です")
    except (OSError, ValueError) as exc:
        print(f"[NG] scenario.js: {exc}")
        return 1

    scene_ids = [scene["id"] for scene in scenes]
    check("シーン構成", True, f"{len(scenes)} シーン、連番と終章を確認")
    check(
        "プロジェクト名",
        scenario.get("project_name") == PROJECT_NAME and BASE_DIR.name == PROJECT_NAME,
        f"scenario={scenario.get('project_name')!r}, folder={BASE_DIR.name!r}",
    )
    source = scenario.get("source")
    source_url = source.get("url") if isinstance(source, dict) else None
    check(
        "原稿の参照",
        isinstance(source_url, str) and (BASE_DIR / source_url).is_file(),
        f"source.url={source_url!r}",
    )

    policy = scenario.get("assets_policy")
    if not isinstance(policy, dict):
        policy = {}
    use_tts = policy.get("audio_mode") == "tts"
    target = scenario.get("target")
    target_language = target.get("language") if isinstance(target, dict) else None
    script_errors = []
    if target_language not in ("ja", "ja-JP"):
        script_errors.append(f"target.language={target_language!r}")
    if use_tts:
        provider = policy.get("tts_provider")
        if not isinstance(provider, str) or not re.fullmatch(r"[^:\s]+:[^:\s]+", provider):
            script_errors.append("assets_policy.tts_provider に「提供元:音声」の指定が必要です")
    for scene in scenes:
        for field in ("title", "image", "short_audio", "long_audio", "short_narration", "long_narration"):
            value = scene.get(field)
            if not isinstance(value, str) or not value.strip():
                script_errors.append(f"{scene['id']}.{field} が空または文字列以外")
            elif field.endswith("_narration") and not contains_japanese(value):
                script_errors.append(f"{scene['id']}.{field} に日本語なし")
        if use_tts:
            # 都度読み上げでも、再生成用の参照が別の場面やモードを指していないか確認する。
            for mode in MODES:
                expected = f"audio/{mode}_{scene['id']}.mp3"
                if scene.get(f"{mode}_audio") != expected:
                    script_errors.append(f"{scene['id']}.{mode}_audio の期待値は {expected}")
    report("台本と素材の必須項目", script_errors, "全場面のタイトル、画像、両モードの音声参照と日本語原稿を確認")

    image_files = sorted((BASE_DIR / "images").glob("*.png"))
    audio_files = sorted(BASE_DIR.rglob("*.mp3"))
    image_refs = [str(scene.get("image", "")) for scene in scenes]
    audio_refs = [str(scene.get(f"{mode}_audio", "")) for scene in scenes for mode in MODES]
    for label, refs, files in (("PNG", image_refs, image_files), ("MP3", audio_refs, audio_files)):
        actual = {path.relative_to(BASE_DIR).as_posix() for path in files}
        if label == "MP3" and use_tts:
            report("都度読み上げ", [f"MP3 が残存 {ref}" for ref in sorted(actual)], "作品内に MP3 なし")
            continue
        errors = compare_sets(set(refs), actual)
        if len(set(refs)) != len(refs):
            errors.append("台本内の参照が重複")
        report(f"{label} 参照と件数", errors, f"台本と実ファイルが一致 ({len(refs)} 件)")

    invalid_png: list[str] = []
    for path in image_files:
        try:
            width, height = png_size(path)
            if path.stat().st_size <= 1000 or width < 1280 or height < 720 or width <= height:
                invalid_png.append(f"{path.name}: {width}×{height}, {path.stat().st_size} バイト")
        except Exception as exc:
            invalid_png.append(f"{path.name}: {exc}")
    if not image_files:
        invalid_png.append("画像ファイルなし")
    report("PNG 実体", invalid_png, "全画像をデコードし、横長・サイズ・解像度を確認")

    measured_durations: dict[str, float] = {}
    if not use_tts:
        invalid_mp3 = []
        ffprobe = find_ffprobe()
        if not ffprobe:
            invalid_mp3.append("ffprobe が見つかりません。AiDiy の ffmpeg フォルダまたは PATH を確認してください")
        elif not audio_files:
            invalid_mp3.append("音声ファイルなし")
        else:
            for path in audio_files:
                try:
                    measured_durations[path.relative_to(BASE_DIR).as_posix()] = measure_mp3(ffprobe, path)
                except (OSError, ValueError, subprocess.SubprocessError) as exc:
                    invalid_mp3.append(f"{path.name}: {exc}")
        report("MP3 実体", invalid_mp3, f"ffprobe で {len(measured_durations)} 件を実測")

    duration_errors: list[str] = []
    for mode in MODES:
        elapsed = 0.0
        for scene in scenes:
            label = f"{scene['id']}.{mode}"
            start = scene.get(f"{mode}_start_sec")
            duration = scene.get(f"{mode}_duration_sec")
            measured = measured_durations.get(str(scene.get(f"{mode}_audio", "")))
            if not is_number(start) or abs(start - elapsed) > 0.01:
                duration_errors.append(f"{label}: 開始 {start!r} / 期待 {elapsed:.3f} 秒")
            if not is_number(duration) or duration <= 0:
                duration_errors.append(f"{label}: 音声尺 {duration!r} が不正")
                continue
            if not use_tts:
                if measured is None:
                    duration_errors.append(f"{label}: 実測値なし")
                elif abs(duration - measured) > DURATION_TOLERANCE:
                    duration_errors.append(f"{label}: 台本 {duration:.3f} / 実測 {measured:.3f} 秒")
            elapsed += duration
        for key in (f"total_{mode}_duration_sec", f"{mode}_duration_sec"):
            if key.startswith("total_") or key in scenario:
                total = scenario.get(key)
                if not is_number(total) or abs(total - elapsed) > 0.01:
                    duration_errors.append(f"{key}: 宣言 {total!r} / 合計 {elapsed:.3f} 秒")
    timing_source = "目安尺" if use_tts else "実測尺"
    report("音声尺と開始位置", duration_errors, f"両モードの{timing_source}、場面の開始位置、総再生時間が一致")

    try:
        timings = load_json(TELOP_PATH)
        telop_errors = compare_sets(set(scene_ids), set(timings))
        for scene in scenes:
            sid = scene["id"]
            if sid not in timings:
                continue
            timing = timings[sid]
            if not isinstance(timing, dict):
                telop_errors.append(f"{sid}: short / long のオブジェクトが必要です")
                continue
            for mode in MODES:
                duration = (
                    scene.get(f"{mode}_duration_sec") if use_tts
                    else measured_durations.get(str(scene.get(f"{mode}_audio", "")))
                )
                if not is_number(duration) or duration <= 0:
                    telop_errors.append(f"{sid}.{mode}: {timing_source}が不明で字幕終端を確認できません")
                    continue
                error = check_telop(
                    str(scene.get(f"{mode}_narration", "")), timing.get(mode),
                    duration,
                )
                if error:
                    telop_errors.append(f"{sid}.{mode}: {error}")
    except (OSError, ValueError) as exc:
        telop_errors = [str(exc)]
    report("telop_timing.json", telop_errors, f"全場面の文数・時刻順・{timing_source}内の表示区間を確認")

    index_content = read_utf8(INDEX_PATH) if INDEX_PATH.is_file() else ""
    index_errors = []
    if not has_scenario_script(index_content):
        index_errors.append("scenario.js の読込なし")
    for marker in ('lang="ja"', 'id="sceneFrame"', 'id="modeBtn"', 'id="subtitle"', "novel_telop_timing.js"):
        if marker not in index_content:
            index_errors.append(f"{marker} なし")
    report("index.html", index_errors, "日本語、台本、場面、モード切替、字幕の読込を確認")

    avatar = policy.get("avatar")
    check(
        "アバター参照",
        isinstance(avatar, str) and avatar in index_content and (BASE_DIR / avatar).is_file(),
        f"scenario.assets_policy.avatar={avatar!r} と index.html、VRM ファイルを照合",
    )

    wrapper_errors = compare_sets(set(scene_ids), {path.stem for path in BASE_DIR.glob("scene_*.html")})
    references = local_references(index_content)
    for index, scene_id in enumerate(scene_ids):
        wrapper_path = BASE_DIR / f"{scene_id}.html"
        if not wrapper_path.is_file():
            continue
        content = read_utf8(wrapper_path)
        if 'lang="ja"' not in content or not has_scenario_script(content):
            wrapper_errors.append(f"{wrapper_path.name}: 日本語設定または scenario.js の読込なし")
        if not re.search(rf"\bwindow\._SCENE_INDEX\s*=\s*{index}\b", content):
            wrapper_errors.append(f"{wrapper_path.name}: window._SCENE_INDEX は {index} を期待")
        references.update(local_references(content))
    report("シーン確認ページ", wrapper_errors, f"{len(scenes)} ページの順序・日本語設定・読込を確認")

    for ref in sorted(references):
        path = BASE_DIR / ref
        if path.suffix == ".js" and path != SCENARIO_PATH and path.is_file():
            references.update(local_references(read_utf8(path)))
    missing = sorted(ref for ref in references if not (BASE_DIR / ref).is_file())
    report("ローカル参照切れ", missing, "HTML と読み込む JS 内の src / href を確認")

    generator_errors = []
    for path in (AUDIO_GENERATOR_PATH, IMAGE_GENERATOR_PATH):
        try:
            ast.parse(read_utf8(path), filename=str(path))
        except (OSError, SyntaxError, ValueError) as exc:
            generator_errors.append(f"{path.name}: {exc}")
    report("再生成スクリプト構文", generator_errors, "音声・画像スクリプトの構文が正常")

    try:
        scenario_json = load_json(SCENARIO_JSON_PATH)
        scenario_json_ok = scenario_json == scenario
        scenario_json_detail = "scenario.js と一致" if scenario_json_ok else "scenario.js と内容不一致"
    except (OSError, ValueError) as exc:
        scenario_json_ok = False
        scenario_json_detail = str(exc)
    check("scenario.json 同期", scenario_json_ok, scenario_json_detail)

    asset_errors = []
    try:
        assets = load_json(ASSETS_PATH)
        if assets.get("project_name") != PROJECT_NAME or assets.get("status") != "complete":
            asset_errors.append("project_name または status が不正")
        asset_policy = assets.get("policy")
        if not isinstance(asset_policy, dict):
            asset_policy = {}
        if asset_policy.get("avatar_model") != avatar:
            asset_errors.append("policy.avatar_model が台本と不一致")
        if (asset_policy.get("audio_mode") == "tts") != use_tts:
            asset_errors.append("policy.audio_mode の都度読み上げ設定が台本と不一致")
        if use_tts and "tts_provider" in asset_policy and asset_policy["tts_provider"] != policy.get("tts_provider"):
            asset_errors.append("policy.tts_provider が台本と不一致")
        sources = asset_policy.get("evidence_source")
        if not isinstance(sources, list) or source_url not in sources:
            asset_errors.append("policy.evidence_source に台本の source.url がありません")
        for mode in MODES:
            key = f"{mode}_duration_sec"
            declared = scenario.get(f"total_{key}")
            total = assets.get(key)
            if not is_number(total) or not is_number(declared) or abs(total - declared) > 0.01:
                asset_errors.append(f"{key}: {total!r} / 台本 {declared!r} 秒")
        if "duration_sec" in assets and assets["duration_sec"] != assets.get("long_duration_sec"):
            asset_errors.append("duration_sec と long_duration_sec が不一致")

        for kind in ("images", "audio"):
            tts_item = kind == "audio" and use_tts
            expected_status = "tts" if tts_item else "generated"
            items = assets.get(kind)
            if not isinstance(items, list):
                asset_errors.append(f"{kind} の配列なし")
                continue
            by_id = {str(item.get("scene_id", "")): item for item in items if isinstance(item, dict)}
            if len(by_id) != len(items):
                asset_errors.append(f"{kind} に重複 ID または不正な項目あり")
            for error in compare_sets(set(scene_ids), set(by_id)):
                asset_errors.append(f"{kind}: {error}")
            for scene in scenes:
                sid = scene["id"]
                if sid not in by_id:
                    continue
                item = by_id[sid]
                if item.get("status") != expected_status:
                    asset_errors.append(f"{kind}.{sid}.status が {expected_status} ではありません")
                for mode in (MODES if kind == "audio" else ("",)):
                    prefix = f"{mode}_" if mode else ""
                    ref = str(scene.get(f"{mode}_audio" if mode else "image", ""))
                    if item.get(f"{prefix}path") != ref:
                        asset_errors.append(f"{kind}.{sid}.{prefix}path が台本の {ref} と不一致")
                        continue
                    path = BASE_DIR / ref
                    if tts_item:
                        if f"{prefix}bytes" in item:
                            asset_errors.append(f"{kind}.{sid}.{prefix}bytes が都度読み上げ設定に残っています")
                    elif not path.is_file() or item.get(f"{prefix}bytes") != path.stat().st_size:
                        asset_errors.append(f"{ref}: ファイルなし、またはバイト数不一致")
                    if mode:
                        duration_key = f"{mode}_duration_sec"
                        duration = item.get(duration_key)
                        declared = scene.get(duration_key)
                        measured = measured_durations.get(ref)
                        if not is_number(duration) or not is_number(declared) or abs(duration - declared) > 0.01:
                            asset_errors.append(f"{ref}: 音声尺 {duration!r} / 台本 {declared!r} 秒")
                        elif not use_tts and (measured is None or abs(duration - measured) > DURATION_TOLERANCE):
                            asset_errors.append(f"{ref}: 音声尺 {duration!r} / 実測 {measured!r} 秒")
    except (OSError, ValueError) as exc:
        asset_errors.append(str(exc))
    report("assets.json 同期", asset_errors, f"台本、素材の状態、全場面の参照、画像サイズ、音声の{timing_source}が一致")

    empty_files = [
        path.relative_to(BASE_DIR).as_posix()
        for path in BASE_DIR.rglob("*")
        if path.is_file() and path.stat().st_size == 0
    ]
    check("空ファイル", not empty_files, "なし" if not empty_files else ", ".join(empty_files))

    failed = 0
    for label, ok, detail in results:
        print(f"[{'OK' if ok else 'NG'}] {label}: {detail}")
        if not ok:
            failed += 1
    print(f"\n最終結果: {'OK' if failed == 0 else 'NG'} ({len(results) - failed}/{len(results)} 項目成功)")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
