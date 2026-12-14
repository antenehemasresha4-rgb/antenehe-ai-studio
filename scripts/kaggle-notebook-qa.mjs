import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const notebookPath = path.join(process.cwd(), "kaggle", "antenehe_film_factory.ipynb");
const notebook = JSON.parse(fs.readFileSync(notebookPath, "utf8"));
if (notebook.nbformat !== 4 || !Array.isArray(notebook.cells)) throw new Error("Kaggle notebook must be valid nbformat 4.");
if (notebook.metadata?.kaggle?.isGpuEnabled !== true || notebook.metadata?.kaggle?.isInternetEnabled !== true) throw new Error("Kaggle metadata must enable GPU and Internet.");
const source = cell => Array.isArray(cell.source) ? cell.source.join("") : String(cell.source ?? "");
const pythonSyntax = spawnSync("python3", ["-c", "import ast, json, sys\nnotebook = json.load(sys.stdin)\nfor index, cell in enumerate(notebook.get('cells', [])):\n    if cell.get('cell_type') == 'code':\n        source = cell.get('source', '')\n        ast.parse(''.join(source) if isinstance(source, list) else str(source), filename=f'notebook-cell-{index}')\nprint('All notebook Python cells parse successfully.')"], { input: JSON.stringify(notebook), encoding: "utf8" });
if (pythonSyntax.status !== 0) throw new Error("Notebook Python syntax validation failed: " + (pythonSyntax.stderr || pythonSyntax.stdout));
const code = notebook.cells.filter(cell => cell.cell_type === "code").map(source).join("\n");
const amharicRegex = String.raw`r"[\u1200-\u137F]"`;
const durationRegex = String.raw`r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)"`;
const concatLine = String.raw`f"file '{p.as_posix()}'\n"`;
if (!code.includes(amharicRegex) || !code.includes(durationRegex) || !code.includes(concatLine)) {
  throw new Error("Prompt language detection, media duration parsing, or FFmpeg concat newlines are malformed.");
}
const required = ["torch.cuda.is_available()", "Wan-AI/Wan2.1-T2V-1.3B-Diffusers", "WanPipeline.from_pretrained", "pipe.enable_model_cpu_offload()", "storyboard-prompts.csv", "MAX_SHOTS = 1", "CHARACTER_LOCK", "OUTPUT_ORIENTATION", "torch.cuda.OutOfMemoryError", "final.mp4", "ENABLE_AMHARIC_TTS = False", "antenehe-kaggle-result.zip", "imageio_ffmpeg.get_ffmpeg_exe()", "torch.cuda.is_bf16_supported()", "gpu_capability[0] >= 8", "TEXT_ENCODER_FP32", "adelay=", "amix=inputs=", "shot_starts.setdefault", "clip_path_for_shot", "clips-current-run.txt", "generation_prompt", "prompt_candidates"];
for (const token of required) if (!code.includes(token)) throw new Error("Kaggle notebook is missing required pipeline step: " + token);
if (!code.includes("archive.extractall(PROJECT_ROOT)") || !code.includes("(PROJECT_ROOT / member.filename).resolve()")) throw new Error("Project ZIP extraction must include path traversal protection.");
if (code.includes('row.get("visual_description_am")')) throw new Error("Wan prompt selection must not silently fall back to Amharic visual descriptions.");
if (code.includes("-shortest") || code.includes("apad[")) throw new Error("Legacy audio mux that truncates narration must not return.");
if (!code.includes("audio_end - video_duration") || !code.includes("stop_mode=clone")) throw new Error("Video must extend when narration is longer than picture.");
if (!code.includes('clip_paths = [clip_path_for_shot(shot) for shot in shots]') || code.includes('sorted(clips_dir.glob("*.mp4"))')) throw new Error("Final assembly must use only the exact current storyboard shot list.");
const markdown = notebook.cells.filter(cell => cell.cell_type === "markdown").map(source).join("\n");
if (!markdown.includes("not a persistent 24/7 API server") || !markdown.includes("Apache-2.0")) throw new Error("Kaggle notebook must disclose compute limits and model license.");
console.log("Kaggle notebook QA passed:", notebook.cells.length, "cells;", required.length, "pipeline checks.");
