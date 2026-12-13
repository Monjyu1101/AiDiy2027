# -*- coding: utf-8 -*-
"""「四コマ漫画_伝説のプログラマ_ja」動画素材一式の最終検証。"""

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


PROJECT_NAME = "四コマ漫画_伝説のプログラマ_ja"
BASE_DIR = Path(__file__).resolve().parent
SCENARIO_PATH = BASE_DIR / "scenario.js"
SCENARIO_JSON_PATH = BASE_DIR / "scenario.json"
INDEX_PATH = BASE_DIR / "index.html"
ASSETS_PATH = BASE_DIR / "assets.json"
AUDIO_GENERATOR_PATH = BASE_DIR / "_gen_audio.py"
IMAGE_GENERATOR_PATH = BASE_DIR / "_gen_scene_images.py"
FINAL_SENTENCE = "この動画は AiDiy のビデオページ生成で作りました。"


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


def seconds(value: object) -> float:
    """不正な秒数は、開始位置・尺の検査で判別できるようにする。"""
    if type(value) in (int, float) and math.isfinite(value):
        return float(value)
    return -1.0


def matches_tts_scene(item: dict, scene: dict) -> bool:
    return all(
        item.get(f"{mode}_path") == scene.get(f"{mode}_audio")
        and f"{mode}_bytes" not in item
        and seconds(item.get(f"{mode}_duration_sec")) == seconds(scene.get(f"{mode}_duration_sec"))
        for mode in ("short", "long")
    )


def missing_local_references(path: Path) -> list[str]:
    content = read_utf8(path)
    missing: list[str] = []
    for reference in re.findall(r'''(?:src|href)=["']([^"'#?]+)''', content):
        if reference.startswith(("http:", "https:", "data:", "//")):
            continue
        if not (path.parent / reference).resolve().is_file():
            missing.append(f"{path.name}: {reference}")
    return missing


def main() -> int:
    if sys.platform == "win32":
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    results: list[tuple[str, bool, str]] = []

    def check(label: str, condition: bool, detail: str) -> None:
        results.append((label, bool(condition), detail))

    scenario_content = read_utf8(SCENARIO_PATH) if SCENARIO_PATH.is_file() else ""
    check(
        "確認 1: scenario.js",
        SCENARIO_PATH.is_file()
        and "window.SCENARIO" in scenario_content
        and "scene_999" in scenario_content,
        "window.SCENARIO と scene_999 を確認",
    )

    scenario: dict = {}
    try:
        scenario = load_scenario(scenario_content)
        check("scenario.js JSON 構文", True, "正常に解析可能")
    except Exception as exc:
        check("scenario.js JSON 構文", False, str(exc))

    policy = scenario.get("assets_policy")
    if not isinstance(policy, dict):
        policy = {}
    tts_mode = policy.get("audio_mode") == "tts"
    raw_scenes = scenario.get("scenes", [])
    scenes = [s for s in raw_scenes if isinstance(s, dict)] if isinstance(raw_scenes, list) else []
    scene_ids = [str(scene.get("id", "")) for scene in scenes]
    expected_ids = [*(f"scene_{number:03d}" for number in range(5)), "scene_999"]
    check(
        "シーン構成",
        scene_ids == expected_ids and len(scenes) == len(raw_scenes),
        f"{len(scene_ids)} シーン / 期待順序: scene_000～scene_004, scene_999",
    )
    check(
        "プロジェクト名",
        scenario.get("project_name") == PROJECT_NAME and BASE_DIR.name == PROJECT_NAME,
        f"scenario={scenario.get('project_name')!r}, folder={BASE_DIR.name!r}",
    )

    required_fields = ("short_narration", "long_narration", "short_audio", "long_audio")
    incomplete_scenes = [
        str(scene.get("id", "(IDなし)"))
        for scene in scenes
        if any(not isinstance(scene.get(field), str) or not scene[field].strip() for field in required_fields)
    ]
    check(
        "確認 7: シーン必須項目",
        bool(scenes) and not incomplete_scenes,
        "全シーンに4項目あり" if not incomplete_scenes else ", ".join(incomplete_scenes),
    )

    japanese_errors = [
        str(scene.get("id", "(IDなし)"))
        for scene in scenes
        if not contains_japanese(scene.get("short_narration"))
        or not contains_japanese(scene.get("long_narration"))
    ]
    target_language = str(scenario.get("target", {}).get("language", ""))
    check(
        "日本語設定・原稿",
        target_language in {"ja", "ja-JP"} and not japanese_errors,
        f"target.language={target_language!r}、全ナレーションが日本語",
    )

    credit_errors: list[str] = []
    visible_fields = (
        "title",
        "kicker",
        "headline",
        "lead",
        "subtitle",
        "background_word",
        "chips",
        "metrics",
        "cards",
        "facts",
        "factual_bullets",
        "evidence",
    )
    aidiy_pattern = re.compile(r"aidiy|ai\s*diy|アイディー?", re.IGNORECASE)
    for scene in scenes:
        scene_id = str(scene.get("id", ""))
        for field in visible_fields:
            if aidiy_pattern.search(json.dumps(scene.get(field, ""), ensure_ascii=False)):
                credit_errors.append(f"{scene_id}.{field}: 表示文言に AiDiy への言及あり")
        for field in ("short_narration", "long_narration"):
            narration = str(scene.get(field, ""))
            if scene_id == "scene_999":
                prefix = narration.removesuffix(FINAL_SENTENCE)
                if (
                    narration.count(FINAL_SENTENCE) != 1
                    or not narration.endswith(FINAL_SENTENCE)
                    or aidiy_pattern.search(prefix)
                ):
                    credit_errors.append(f"scene_999.{field}: 最後のひとこと以外に言及あり")
            elif aidiy_pattern.search(narration):
                credit_errors.append(f"{scene_id}.{field}: 本編に AiDiy への言及あり")
    index_for_credit = read_utf8(INDEX_PATH) if INDEX_PATH.is_file() else ""
    for class_name in ("brand", "top-note"):
        match = re.search(
            rf'<div class="{re.escape(class_name)}">(.*?)</div>',
            index_for_credit,
            flags=re.DOTALL,
        )
        if match and aidiy_pattern.search(match.group(1)):
            credit_errors.append(f"index.html.{class_name}: 冒頭表示に AiDiy への言及あり")
    check(
        "確認 6: AiDiy への言及",
        not credit_errors,
        "本編ナレーションに言及なし、scene_999 の各ナレーション末尾だけ"
        if not credit_errors
        else "; ".join(credit_errors),
    )

    image_files = sorted((BASE_DIR / "images").glob("*.png"))
    audio_files = sorted((BASE_DIR / "audio").glob("*.mp3"))
    check("確認 2: PNG 枚数", len(image_files) == 6, f"{len(image_files)} 枚（必要: 6 枚）")
    if tts_mode:
        check(
            "確認 3: TTS 都度合成設定",
            policy.get("tts_provider") == "edge:female" and policy.get("audio_dir") == "audio",
            f"tts_provider={policy.get('tts_provider')!r}、音声ディレクトリ={policy.get('audio_dir')!r}",
        )
    else:
        check("確認 3: MP3 個数", len(audio_files) == 12, f"{len(audio_files)} 個（必要: 12 個）")

    expected_images = {
        str(scene.get("image", "")) for scene in scenes if isinstance(scene, dict) and scene.get("image")
    }
    expected_audio = {
        str(scene.get(field, ""))
        for scene in scenes
        if isinstance(scene, dict)
        for field in ("short_audio", "long_audio")
        if scene.get(field)
    }
    actual_images = {path.relative_to(BASE_DIR).as_posix() for path in image_files}
    actual_audio = {path.relative_to(BASE_DIR).as_posix() for path in audio_files}
    check(
        "画像参照の対応",
        expected_images == actual_images,
        f"scenario {len(expected_images)} 件 / disk {len(actual_images)} 件",
    )
    # TTS でも一括生成時の出力パスと各シーン・短長の対応を検査する。
    paths_ok = all(
        scene.get(f"{mode}_audio") == f"audio/{mode}_{scene.get('id')}.mp3"
        for scene in scenes
        for mode in ("short", "long")
    )
    check(
        "音声参照の対応",
        paths_ok and len(expected_audio) == 12
        and (actual_audio <= expected_audio if tts_mode else actual_audio == expected_audio),
        f"台本 {len(expected_audio)} 件 / MP3 {len(actual_audio)} 件" + ("（都度合成可）" if tts_mode else ""),
    )

    invalid_png: list[str] = []
    for path in image_files:
        try:
            width, height = png_size(path)
            if path.stat().st_size <= 1000 or width < 1280 or height < 720:
                invalid_png.append(path.name)
        except Exception:
            invalid_png.append(path.name)
    check("PNG 実体", not invalid_png, "全ファイル正常" if not invalid_png else ", ".join(invalid_png))

    invalid_mp3 = [
        path.name for path in audio_files if path.stat().st_size <= 500 or not mp3_has_header(path)
    ]
    measured_durations: dict[str, float] = {}
    ffprobe = shutil.which("ffprobe")
    if ffprobe and not invalid_mp3:
        for path in audio_files:
            probe = subprocess.run(
                [
                    ffprobe,
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "default=noprint_wrappers=1:nokey=1",
                    str(path),
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
            )
            try:
                duration = float(probe.stdout.strip())
            except ValueError:
                duration = 0.0
            if probe.returncode != 0 or not math.isfinite(duration) or duration <= 0:
                invalid_mp3.append(path.name)
            else:
                measured_durations[path.relative_to(BASE_DIR).as_posix()] = duration
    if audio_files:
        check("MP3 実体", not invalid_mp3, "全ファイル正常" if not invalid_mp3 else ", ".join(invalid_mp3))

    duration_errors: list[str] = []
    total_errors: list[str] = []
    for mode in ("short", "long"):
        actual_total = 0.0
        for scene in scenes:
            audio = str(scene.get(f"{mode}_audio", ""))
            start = seconds(scene.get(f"{mode}_start_sec"))
            declared = seconds(scene.get(f"{mode}_duration_sec"))
            if declared <= 0 or abs(start - actual_total) > 0.01:
                duration_errors.append(f"{audio}: 開始 {start:.3f} / 期待 {actual_total:.3f} / 尺 {declared:.3f}")
            actual_total += declared
            measured = measured_durations.get(audio)
            if measured is not None and abs(declared - measured) > 0.15:
                duration_errors.append(f"{audio}: 宣言 {declared:.3f} / 実測 {measured:.3f}")
            elif not tts_mode and measured is None:
                duration_errors.append(f"{audio}: 実測値なし（MP3 と ffprobe を確認）")
        declared_total = seconds(scenario.get(f"total_{mode}_duration_sec"))
        if declared_total <= 0 or abs(actual_total - declared_total) > 0.01:
            total_errors.append(f"{mode}: 宣言 {declared_total:.3f} / 合計 {actual_total:.3f}")
    check(
        "シーンの開始位置・音声尺",
        bool(scenes) and not duration_errors,
        "; ".join(duration_errors) or f"短長の開始位置・尺が正常（MP3 実測 {len(measured_durations)} 件）",
    )
    check(
        "全体尺の集計",
        not total_errors,
        "short / long とも一致" if not total_errors else "; ".join(total_errors),
    )

    index_content = read_utf8(INDEX_PATH) if INDEX_PATH.is_file() else ""
    check(
        "確認 4: index.html",
        INDEX_PATH.is_file() and PROJECT_NAME in index_content,
        f"フォルダ名 {PROJECT_NAME} の記載を確認",
    )
    check(
        "index.html 日本語・シナリオ読込",
        '<html lang="ja">' in index_content and 'src="scenario.js"' in index_content,
        "lang=ja と scenario.js 読込を確認",
    )
    # 独自に改修される他作品の HTML には依存せず、この作品の必須要素を照合する。
    controls = ("sceneFrame", "subtitle", "playBtn", "modeBtn", "speakerBtn", "prevBtn", "nextBtn",
                "restartBtn", "lastBtn", "progressFill", "timer", "ttsStatus")
    required_player_parts = [f'id="{key}"' for key in controls] + ["window.SCENARIO"]
    if tts_mode:
        required_player_parts.extend((
            "audio_mode", "tts_provider", "short_narration", "long_narration",
            "/aidiy_text_to_speech/synthesize", "speech_text", "playSceneTts(",
        ))
    missing_parts = [part for part in required_player_parts if part not in index_content]
    check(
        "確認 8: 四コマプレイヤー構成",
        not missing_parts,
        "必須要素あり" if not missing_parts else "不足: " + ", ".join(missing_parts),
    )
    avatar = str(policy.get("avatar", ""))
    avatar_ok = (
        "VRM_female.vrm" in avatar
        and "VRM_AiDiy" not in scenario_content
        and "VRM_female.vrm" in index_content
        and "VRM_AiDiy" not in index_content
    )
    check("アバター設定", avatar_ok, f"scenario avatar={avatar!r} / index.html を確認")
    avatar_path = (BASE_DIR / avatar).resolve() if avatar else Path()
    check("VRM 実体", bool(avatar) and avatar_path.is_file(), str(avatar_path))

    wrapper_errors: list[str] = []
    for index, scene in enumerate(scenes):
        scene_id = str(scene.get("id", ""))
        wrapper_path = BASE_DIR / f"{scene_id}.html"
        wrapper_content = read_utf8(wrapper_path) if wrapper_path.is_file() else ""
        if (
            not wrapper_path.is_file()
            or '<html lang="ja">' not in wrapper_content
            or f"window._SCENE_INDEX = {index};" not in wrapper_content
            or 'src="scenario.js"' not in wrapper_content
        ):
            wrapper_errors.append(wrapper_path.name)
    check(
        "シーン確認ページ",
        not wrapper_errors,
        f"{len(scenes)} ページの順序・日本語設定・読込が正常"
        if not wrapper_errors
        else ", ".join(wrapper_errors),
    )

    reference_errors: list[str] = []
    for path in (INDEX_PATH, *(BASE_DIR / f"{scene_id}.html" for scene_id in scene_ids)):
        if path.is_file():
            reference_errors.extend(missing_local_references(path))
    check(
        "HTML ローカル参照",
        not reference_errors,
        "index.html と全シーンページに参照切れなし"
        if not reference_errors
        else "; ".join(reference_errors),
    )

    check("確認 5: _gen_audio.py", AUDIO_GENERATOR_PATH.is_file(), AUDIO_GENERATOR_PATH.name)
    script_errors: list[str] = []
    for path in (AUDIO_GENERATOR_PATH, IMAGE_GENERATOR_PATH):
        if not path.is_file():
            script_errors.append(f"{path.name}: なし")
            continue
        try:
            ast.parse(read_utf8(path), filename=str(path))
        except SyntaxError as exc:
            script_errors.append(f"{path.name}:{exc.lineno}: {exc.msg}")
    check(
        "生成補助スクリプト構文",
        not script_errors,
        "2本とも正常" if not script_errors else "; ".join(script_errors),
    )
    audio_script = read_utf8(AUDIO_GENERATOR_PATH) if AUDIO_GENERATOR_PATH.is_file() else ""
    image_script = read_utf8(IMAGE_GENERATOR_PATH) if IMAGE_GENERATOR_PATH.is_file() else ""
    generator_ok = (
        "TTS_LANGUAGE = 'ja'" in audio_script
        and PROJECT_NAME in audio_script
        and '"scenario.js"' in audio_script
        and PROJECT_NAME in image_script
        and '"scenario.js"' in image_script
    )
    check("生成補助スクリプト設定", generator_ok, "日本語・対象フォルダ・scenario.js 連携を確認")

    stale_markers = ("AiDiy紹介__all_ja", "VRM_AiDiy", "small anecdote")
    checked_texts = {
        "scenario.js": scenario_content,
        "index.html": index_content,
        AUDIO_GENERATOR_PATH.name: audio_script,
        IMAGE_GENERATOR_PATH.name: image_script,
    }
    stale_found = [
        f"{name}: {marker}"
        for name, content in checked_texts.items()
        for marker in stale_markers
        if marker in content
    ]
    check(
        "テンプレート固有文言",
        not stale_found,
        "残存なし" if not stale_found else "; ".join(stale_found),
    )

    try:
        scenario_json = load_json(SCENARIO_JSON_PATH)
        scenario_json_ok = scenario_json == scenario
        scenario_json_detail = "scenario.js と一致" if scenario_json_ok else "scenario.js と内容不一致"
    except Exception as exc:
        scenario_json_ok = False
        scenario_json_detail = str(exc)
    check("scenario.json 同期", scenario_json_ok, scenario_json_detail)

    try:
        assets = load_json(ASSETS_PATH)
        asset_images = {
            str(item.get("path", "")) for item in assets.get("images", []) if isinstance(item, dict)
        }
        asset_audio = {
            str(item.get(field, ""))
            for item in assets.get("audio", [])
            if isinstance(item, dict)
            for field in ("short_path", "long_path")
            if item.get(field)
        }
        image_items = [item for item in assets.get("images", []) if isinstance(item, dict)]
        audio_items = [item for item in assets.get("audio", []) if isinstance(item, dict)]
        image_metadata_ok = all(
            (BASE_DIR / str(item.get("path", ""))).is_file()
            and item.get("bytes") == (BASE_DIR / str(item.get("path", ""))).stat().st_size
            for item in image_items
        )
        asset_policy = assets.get("policy", {})
        if tts_mode:
            by_id = {item.get("scene_id"): item for item in audio_items}
            audio_metadata_ok = (
                asset_policy.get("audio_mode") == "tts"
                and asset_policy.get("audio_generation") == "edge_female"
                and asset_policy.get("language") == "ja"
                and len(assets["audio"]) == len(by_id) == len(scenes)
                and set(by_id) == set(scene_ids)
                and all(matches_tts_scene(by_id[scene["id"]], scene) for scene in scenes)
            )
        else:
            audio_metadata_ok = asset_policy.get("audio_mode") != "tts" and all(
                (BASE_DIR / str(item.get(field, ""))).is_file()
                and item.get(f"{mode}_bytes") == (BASE_DIR / str(item.get(field, ""))).stat().st_size
                and abs(
                    float(item.get(f"{mode}_duration_sec", 0))
                    - measured_durations.get(str(item.get(field, "")), 0.0)
                ) <= 0.15
                for item in audio_items
                for mode, field in (("short", "short_path"), ("long", "long_path"))
            )
        assets_ok = (
            assets.get("project_name") == PROJECT_NAME
            and assets.get("status") == "complete"
            and assets.get("policy", {}).get("avatar_model") == "../_vrm/VRM_female.vrm"
            and "本好きの下剋上" not in json.dumps(assets, ensure_ascii=False)
            and asset_images == expected_images
            and asset_audio == expected_audio
            and all(item.get("status") == "generated" for item in image_items)
            and all(item.get("status") == ("tts" if tts_mode else "generated") for item in audio_items)
            and image_metadata_ok
            and audio_metadata_ok
        )
        assets_detail = "台本・素材設定と一致" if assets_ok else "参照・尺・件数・状態・設定のいずれかが不一致"
    except Exception as exc:
        assets_ok = False
        assets_detail = str(exc)
    check("assets.json 同期", assets_ok, assets_detail)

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
