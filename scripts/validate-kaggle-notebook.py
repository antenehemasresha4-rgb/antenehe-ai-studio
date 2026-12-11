#!/usr/bin/env python3
"""Validate the committed Kaggle notebook JSON and Python code cells."""
import ast
import json
from pathlib import Path

path = Path("kaggle/antenehe_film_factory.ipynb")
notebook = json.loads(path.read_text(encoding="utf-8"))
assert notebook.get("nbformat") == 4, "Expected nbformat 4"
cells = notebook.get("cells", [])
assert len(cells) >= 8, "Notebook is missing required workflow cells"
code_cells = 0
for index, cell in enumerate(cells):
    source = cell.get("source", "")
    if isinstance(source, list):
        source = "".join(source)
    if cell.get("cell_type") == "code":
        code_cells += 1
        compile(source, f"{path}:cell-{index}", "exec")
assert code_cells >= 7, "Notebook does not contain the expected inference pipeline"
source = path.read_text(encoding="utf-8")
for marker in ("Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "antenehe-kaggle-result.zip", "ENABLE_AMHARIC_TTS"):
    assert marker in source, f"Missing pipeline marker: {marker}"
print(f"Validated {len(cells)} notebook cells and {code_cells} Python code cells.")
