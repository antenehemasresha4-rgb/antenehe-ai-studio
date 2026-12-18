#!/usr/bin/env python3
"""Validate Antenehe Kaggle notebooks and compile every Python code cell."""
import json
from pathlib import Path

def validate_notebook(path: Path, min_cells: int, min_code_cells: int):
    notebook = json.loads(path.read_text(encoding="utf-8"))
    assert notebook.get("nbformat") == 4, f"{path}: expected nbformat 4"
    cells = notebook.get("cells", [])
    assert len(cells) >= min_cells, f"{path}: missing required notebook cells"
    code_cells = 0
    for index, cell in enumerate(cells):
        source = cell.get("source", "")
        if isinstance(source, list):
            source = "".join(source)
        if cell.get("cell_type") == "code":
            code_cells += 1
            compile(source, f"{path}:cell-{index}", "exec")
    assert code_cells >= min_code_cells, f"{path}: expected at least {min_code_cells} Python cells"
    print(f"Validated {path}: {len(cells)} cells, {code_cells} Python cells.")
    return notebook

factory_path = Path("kaggle/antenehe_film_factory.ipynb")
factory = validate_notebook(factory_path, min_cells=8, min_code_cells=7)
factory_text = factory_path.read_text(encoding="utf-8")
for marker in (
    "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
    "render-plan.csv", "renderPlanReady", "fingerprint", ", hashlib", "hashlib.sha256",
    "ENABLE_AMHARIC_TTS = True", "load_amharic_tts", "gabar-tech/chatterbox-amharic", "chatterbox-tts @ git+https://github.com/resemble-ai/chatterbox", "voiceTimeline", "ttsLicense",
    "Character identity and wardrobe continuity", "voice_lines = []", "MAX_SHOTS == 0 and not voice_lines",
    "tpad=stop_mode=clone", "rendered_scene_ids", "rendered_duration_seconds", "def parse_timecode(value):",
    "explicit_start = parse_timecode(line.get(", "shot_actual_durations", "video_duration = sum(shot_actual_durations)",
    "scene_cursors", "authored_timecode_used", "def format_srt_timecode(seconds):",
    "rendered_subtitles.srt", "subtitleFile", "adelay=", "amix=inputs=", "videoDurationSeconds",
    "voice_profiles", "VOICE_CLONING_CONSENT_CONFIRMED", "audio_prompt_path=str(profile) if profile is not None else None", "profile_duration < 10.0", "CC-BY-SA-4.0", "TTS-ATTRIBUTION.md",
    "BURN_AMHARIC_SUBTITLES = True", "NotoSansEthiopic-Regular.ttf", "subtitlesBurnedIn", "not frame-accurate lip-synced", "antenehe-kaggle-result.zip"
):
    assert marker in factory_text, f"Current Film Factory missing: {marker}"

retired_path = Path("kaggle/antenehe_cinema_production.ipynb")
retired = validate_notebook(retired_path, min_cells=2, min_code_cells=1)
retired_text = retired_path.read_text(encoding="utf-8")
assert "retired notebook" in retired_text.lower(), "Old Cinema notebook must be clearly retired."
assert "antenehe_film_factory.ipynb" in retired_text, "Old Cinema notebook must link to Film Factory."

media_path = Path("kaggle/antenehe_media_lab.ipynb")
media = validate_notebook(media_path, min_cells=3, min_code_cells=2)
media_text = media_path.read_text(encoding="utf-8")
assert "antenehe_film_factory.ipynb" in media_text, "Legacy Media Lab must direct users to the current Film Factory notebook."
print("All Kaggle notebook JSON, Python-cell, render-plan, TTS and retirement checks passed.")
