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

legacy_factory = Path("kaggle/antenehe_film_factory.ipynb")
factory = validate_notebook(legacy_factory, min_cells=8, min_code_cells=7)
factory_text = legacy_factory.read_text(encoding="utf-8")
for marker in ("Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "antenehe-kaggle-result.zip", "ENABLE_AMHARIC_TTS"):
    assert marker in factory_text, f"Legacy fallback missing: {marker}"

cinema_path = Path("kaggle/antenehe_cinema_production.ipynb")
cinema = validate_notebook(cinema_path, min_cells=9, min_code_cells=7)
cinema_text = cinema_path.read_text(encoding="utf-8")
for marker in (
    "Lightricks/LTX-Video", "ltxv-2b-0.9.8-distilled.safetensors",
    "ltxv-spatial-upscaler-0.9.8.safetensors", "ACCEPT_LTX_LICENSE",
    "antenehe-cinema-result.zip", "conditioning_media_paths",
    "KAGGLE_REMAINING_GPU_HOURS", "MODEL_DTYPE",
    "HF_CACHE_MIN_GB = 32.0", "negative_prompt=NEGATIVE_PROMPT",
    "transformers==4.51.3", "diffusers==0.32.2",
    "huggingface-hub==0.30.2", "base_visual_prompt"
):
    assert marker in cinema_text, f"Cinema production notebook missing pipeline marker: {marker}"

media_path = Path("kaggle/antenehe_media_lab.ipynb")
media = validate_notebook(media_path, min_cells=3, min_code_cells=2)
media_text = media_path.read_text(encoding="utf-8")
assert "antenehe_cinema_production.ipynb" in media_text, "Legacy Media Lab must direct users to the main Cinema Production notebook."
print("All Kaggle notebook JSON and Python-cell checks passed.")
