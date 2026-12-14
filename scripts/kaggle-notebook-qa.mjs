import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const notebookPath = path.join(process.cwd(), "kaggle", "antenehe_film_factory.ipynb");
const notebook = JSON.parse(fs.readFileSync(notebookPath, "utf8"));
if (notebook.nbformat !== 4 || !Array.isArray(notebook.cells)) {
  throw new Error("Kaggle notebook must be a valid nbformat 4 document.");
}
if (notebook.metadata?.kaggle?.isGpuEnabled !== true || notebook.metadata?.kaggle?.isInternetEnabled !== true) {
  throw new Error("Kaggle notebook metadata must enable GPU and Internet.");
}
const source = cell => Array.isArray(cell.source) ? cell.source.join("") : String(cell.source ?? "");
const pythonSyntax = spawnSync("python3", ["-c", [
  "import ast, json, sys",
  "notebook = json.load(sys.stdin)",
  "for index, cell in enumerate(notebook.get('cells', [])):",
  "    if cell.get('cell_type') == 'code':",
  "        source = cell.get('source', '')",
  "        ast.parse(''.join(source) if isinstance(source, list) else str(source), filename=f'notebook-cell-{index}')",
  "print('All notebook Python cells parse successfully.')"
].join("\\n")], { input: JSON.stringify(notebook), encoding: "utf8" });
if (pythonSyntax.status !== 0) {
  throw new Error("Notebook Python syntax validation failed: " + (pythonSyntax.stderr || pythonSyntax.stdout));
}

const code = notebook.cells.filter(cell => cell.cell_type === "code").map(source).join("\n");
const required = [
  "torch.cuda.is_available()", "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
  "WanPipeline.from_pretrained", "pipe.enable_model_cpu_offload()",
  "storyboard-prompts.csv", "MAX_SHOTS = 1", "CHARACTER_LOCK",
  "OUTPUT_ORIENTATION", "torch.cuda.OutOfMemoryError", "final.mp4",
  "ENABLE_AMHARIC_TTS = False", "antenehe-kaggle-result.zip",
  "imageio_ffmpeg.get_ffmpeg_exe()", "torch.cuda.is_bf16_supported()",
  "TEXT_ENCODER_FP32", "adelay=", "amix=inputs=", "shot_starts.setdefault",
  "clip_path_for_shot", "clips-current-run.txt", "generation_prompt",
  "prompt_candidates", "\\u1200-\\u137F"
];
for (const token of required) {
  if (!code.includes(token)) throw new Error("Kaggle notebook is missing required pipeline step: " + token);
}
if (!code.includes("archive.extractall(PROJECT_ROOT)") || !code.includes("(PROJECT_ROOT / member.filename).resolve()")) {
  throw new Error("Kaggle project ZIP extraction must include path traversal protection.");
}
if (code.includes("visual_description_am")) {
  throw new Error("Wan prompt selection must not silently fall back to Amharic visual descriptions.");
}
if (code.includes("-shortest") || code.includes("apad[")) {
  throw new Error("Legacy audio mux that truncates narration must not return.");
}
if (!code.includes("audio_end - video_duration") || !code.includes("stop_mode=clone")) {
  throw new Error("Video must extend when narration is longer than the picture edit.");
}
if (!code.includes('clip_paths = [clip_path_for_shot(shot) for shot in shots]') ||
    code.includes('sorted(clips_dir.glob("*.mp4"))')) {
  throw new Error("Final assembly must use only the exact current storyboard shot list, never every MP4 in the folder.");
}
const markdown = notebook.cells.filter(cell => cell.cell_type === "markdown").map(source).join("\n");
if (!markdown.includes("not a persistent 24/7 API server") || !markdown.includes("Apache-2.0")) {
  throw new Error("Kaggle notebook must disclose compute limits and model license.");
}
console.log("Kaggle notebook QA passed:", notebook.cells.length, "cells;", required.length, "pipeline checks.");
