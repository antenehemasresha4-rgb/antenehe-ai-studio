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
factory_text = chr(10).join("".join(cell.get("source", [])) if isinstance(cell.get("source", []), list) else str(cell.get("source", "")) for cell in factory.get("cells", []))
for marker in (
    "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
    "render-plan.csv", "renderPlanReady", "fingerprint", ", hashlib", "hashlib.sha256",
    "ENABLE_AMHARIC_TTS = True", "load_amharic_tts", "gabar-tech/chatterbox-amharic",
    "TTS_MODEL_REVISION = \"ddaf3dfe40a094d725f28a45132713a68c23849f\"",
    "TTS_BASE_REVISION = \"5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18\"",
    "chatterbox-tts @ git+https://github.com/resemble-ai/chatterbox@5de7a54aa4e5e2baadb0182dde554908b48b85c2",
    "voiceTimeline", "ttsLicense",
    "Character identity and wardrobe continuity", "voice_lines = []", "MAX_SHOTS == 0 and not voice_lines",
    "tpad=stop_mode=clone", "rendered_scene_ids", "rendered_duration_seconds", "def parse_timecode(value):",
    "explicit_start = parse_timecode(line.get(", "shot_actual_durations", "video_duration = sum(shot_actual_durations)",
    "scene_cursors", "authored_timecode_used", "def format_srt_timecode(seconds):",
    "rendered_subtitles.srt", "subtitleFile", "adelay=", "amix=inputs=", "videoDurationSeconds",
    "voice_profiles", "VOICE_CLONING_CONSENT_CONFIRMED = False", "audio_prompt_path=str(profile) if profile is not None else None", "profile_duration < 10.0", "CC-BY-SA-4.0", "TTS-ATTRIBUTION.md", "Resemble PerTh watermark",
    "BURN_AMHARIC_SUBTITLES = True", "NotoSansEthiopic-Regular.ttf", "subtitlesBurnedIn", "not frame-accurate lip-synced", "antenehe-kaggle-result.zip"
):
    assert marker in factory_text, f"Current Film Factory missing: {marker}"
assert "OmniVoice" not in factory_text, "Commercial Kaggle Film Factory must not use the non-commercial OmniVoice base."
assert "CC-BY-NC-4.0" not in factory_text, "Non-commercial TTS license must not enter the commercial-oriented Kaggle pipeline."

for obsolete in (
    Path("kaggle/antenehe_cinema_production.ipynb"),
    Path("kaggle/antenehe_media_lab.ipynb")
):
    assert not obsolete.exists(), f"Obsolete notebook should not ship: {obsolete}"

print("Current Film Factory notebook JSON, Python-cell, render-plan, TTS license and voice-consent checks passed.")
