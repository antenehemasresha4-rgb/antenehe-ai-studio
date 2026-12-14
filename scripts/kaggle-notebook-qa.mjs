import fs from "node:fs";
import path from "node:path";

const notebookPath = path.join(process.cwd(), "kaggle", "antenehe_film_factory.ipynb");
const notebook = JSON.parse(fs.readFileSync(notebookPath, "utf8"));
if (notebook.nbformat !== 4 || !Array.isArray(notebook.cells)) {
  throw new Error("Kaggle notebook must be a valid nbformat 4 document.");
}
if (notebook.metadata?.kaggle?.isGpuEnabled !== true || notebook.metadata?.kaggle?.isInternetEnabled !== true) {
  throw new Error("Kaggle notebook metadata must enable GPU and Internet.");
}
const source = cell => Array.isArray(cell.source) ? cell.source.join("") : String(cell.source ?? "");
const code = notebook.cells.filter(cell => cell.cell_type === "code").map(source).join("\n");
const required = [
  "torch.cuda.is_available()",
  "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
  "WanPipeline.from_pretrained",
  "pipe.enable_model_cpu_offload()",
  "storyboard-prompts.csv",
  "MAX_SHOTS",
  "CHARACTER_LOCK",
  "OUTPUT_ORIENTATION",
  "torch.cuda.OutOfMemoryError",
  "final.mp4",
  "ENABLE_AMHARIC_TTS",
  "antenehe-kaggle-result.zip",
  "imageio_ffmpeg.get_ffmpeg_exe()"
];
for (const token of required) {
  if (!code.includes(token)) throw new Error("Kaggle notebook is missing required pipeline step: " + token);
}
if (!code.includes("archive.extractall(PROJECT_ROOT)") || !code.includes("(PROJECT_ROOT / member.filename).resolve()")) {
  throw new Error("Kaggle project ZIP extraction must include path traversal protection.");
}
if (!code.includes("concat_file.write_text")) {
  throw new Error("Kaggle notebook is missing the FFmpeg concat manifest.");
}
const markdown = notebook.cells.filter(cell => cell.cell_type === "markdown").map(source).join("\n");
if (!markdown.includes("not a persistent 24/7 API server") || !markdown.includes("Apache-2.0")) {
  throw new Error("Kaggle notebook must disclose compute limits and model license.");
}
console.log("Kaggle notebook QA passed:", notebook.cells.length, "cells;", required.length, "pipeline checks.");
