import { APP_VERSION, serializeProject, safeFilename, buildFountain, buildShotCsv, buildSrt, buildVtt } from "./core.js";

const ZIP_MODULE = "https://esm.sh/jszip@3.10.1?bundle";

function csvCell(value) {
  return '"' + String(value ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ") + '"';
}
function csv(rows) {
  return rows.map(row => row.map(csvCell).join(",")).join("\r\n");
}

export function buildStoryboardCsv(project) {
  const scenes = new Map((project.scenes || []).map(scene => [scene.id, scene]));
  const rows = [["scene_id", "scene_number", "scene_name", "location", "time_of_day", "frame", "visual_description_am", "generation_prompt", "camera", "lighting", "continuity"]];
  const records = project.records?.storyboards || [];
  if (records.length) {
    for (const item of records) {
      const scene = scenes.get(item.sceneId) || {};
      rows.push([
        item.sceneId || scene.id || "",
        scene.number || "",
        scene.name || item.scene || "",
        scene.location || "",
        scene.time || "",
        item.frame || "",
        item.visual || "",
        item.promptEnglish || item.promptEn || item.generationPrompt || item.prompt || item.visual || "",
        item.camera || "",
        item.lighting || "",
        item.continuity || ""
      ]);
    }
  } else {
    for (const scene of project.scenes || []) {
      rows.push([scene.id, scene.number, scene.name, scene.location, scene.time, "", scene.summary, scene.summary, "", "", ""]);
    }
  }
  return csv(rows);
}

export function buildVoiceLinesCsv(project) {
  const rows = [["scene_id", "scene", "speaker", "voice_type", "text_am", "notes"]];
  for (const cue of project.records?.soundCues || []) {
    const type = String(cue.type || "").toLowerCase();
    if (!["dialogue", "adr", "voiceover", "narration"].includes(type)) continue;
    const scene = (project.scenes || []).find(item => item.id === cue.sceneId);
    rows.push([cue.sceneId || "", scene?.name || cue.scene || "", cue.speaker || "", cue.type || "", cue.text || cue.cue || "", cue.notes || ""]);
  }
  return csv(rows);
}

export function makeKaggleManifest(project) {
  return {
    packageFormat: "antenehe-kaggle-film-project",
    packageVersion: 1,
    studioVersion: APP_VERSION,
    projectId: String(project.id || ""),
    projectTitle: String(project.title || "Untitled film"),
    projectSchemaVersion: Number(project.schemaVersion || 1),
    language: project.language || "am",
    genre: project.genre || "",
    targetDurationMinutes: Number(project.targetDurationMinutes || 30),
    projectJson: "project.json",
    screenplay: "screenplay.fountain",
    storyboardPrompts: "storyboard-prompts.csv",
    voiceLines: "voice-lines.csv",
    shots: "shots.csv",
    subtitlesSrt: "subtitles.srt",
    subtitlesVtt: "subtitles.vtt",
    containsSourceMedia: false,
    notes: [
      "This package contains project data and production prompts, not local media binaries.",
      "Source files remain on the user's device and must be added separately to Kaggle as a private dataset if required.",
      "Use English generation_prompt values for best compatibility with Wan2.1; Amharic dialogue and subtitles remain UTF-8."
    ]
  };
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function exportKaggleProject(project) {
  const imported = await import(ZIP_MODULE);
  const JSZip = imported.default || imported;
  const zip = new JSZip();
  const folder = safeFilename(project.title) + "-kaggle-package";
  zip.file(folder + "/manifest.json", JSON.stringify(makeKaggleManifest(project), null, 2));
  zip.file(folder + "/project.json", serializeProject(project));
  zip.file(folder + "/screenplay.fountain", buildFountain(project));
  zip.file(folder + "/storyboard-prompts.csv", buildStoryboardCsv(project));
  zip.file(folder + "/voice-lines.csv", buildVoiceLinesCsv(project));
  zip.file(folder + "/shots.csv", buildShotCsv(project));
  zip.file(folder + "/subtitles.srt", buildSrt(project));
  zip.file(folder + "/subtitles.vtt", buildVtt(project));
  zip.file(folder + "/README-AM.md", [
    "# Antenehe AI STUDIO — Kaggle Film Package",
    "",
    "1. Upload this ZIP as a Kaggle Dataset and attach it to the Antenehe Kaggle Film Factory notebook.",
    "2. Enable a GPU accelerator in Notebook Settings.",
    "3. Run the notebook's preflight cell, then generate a small test clip first.",
    "4. Review every Amharic prompt, voice line and generated clip before the final render.",
    "5. Download the notebook output ZIP. Import the final MP4 into Antenehe AI STUDIO's Final Video Editor.",
    "",
    "This archive contains project data and prompts only. Original source media is not included.",
    "Never put Kaggle API tokens, Hugging Face tokens or passwords in this package."
  ].join("\n"));
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
  downloadBlob(blob, folder + ".zip");
  return { filename: folder + ".zip", bytes: blob.size };
}

export function renderKaggleBridge(language, project) {
  const am = language === "am";
  const sceneCount = (project.scenes || []).length;
  const storyboardCount = (project.records?.storyboards || []).length;
  const targetMinutes = Number(project.targetDurationMinutes) || 30;
  const title = am ? "Kaggle AI Film Pipeline" : "Kaggle AI Film Pipeline";
  const description = am
    ? "የፊልም ፕሮጀክትህን ለKaggle GPU Notebook አዘጋጅ፤ በነፃ Wan2.1 ሞዴል ክሊፖችን አመንጭ፣ final MP4-ን ወደ Final Video Editor መልስ።"
    : "Export your project, download the Kaggle Film Factory notebook, render Wan2.1 clips on a free Kaggle GPU session, then import final.mp4 into the Final Video Editor.";
  return '<section class="panel" id="kaggleBridge"><div class="panel-head"><h2>▣ ' + title + '</h2><span class="tag good">Export / Import</span></div>' +
    '<p>' + description + '</p>' +
    '<div class="grid grid-3">' +
    '<div class="stat-card"><div class="stat-label">' + (am ? "ፕሮጀክቱ ትዕይንቶች" : "Scenes") + '</div><div class="stat-value">' + sceneCount + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">' + (am ? "Storyboard frames" : "Storyboard frames") + '</div><div class="stat-value">' + storyboardCount + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">Target</div><div class="stat-value">' + targetMinutes + ' min</div></div></div>' +
    '<div class="notice info">' + (am ? "ZIP ውስጥ project JSON፣ screenplay፣ storyboard prompts፣ voice lines እና subtitles ይካተታሉ፤ ትላልቅ source media አይካተትም። Wan2.1 ለተሻለ ውጤት English visual prompts ይፈልጋል። Kaggle GPU quota ውስን ነው፤ በ1 shot ጀምር።" : "The ZIP includes project JSON, screenplay, storyboard prompts, voice lines and subtitles; local source media is excluded. Wan2.1 works best with human-reviewed English visual prompts. Kaggle GPU quota is limited; start with one shot.") + '</div>' +
    '<div class="form-actions"><button class="button" type="button" id="kaggleExport">↓ ' + (am ? "Kaggle Project ZIP አውጣ" : "Export Kaggle Project ZIP") + '</button><button class="button button-ghost" type="button" id="kaggleOpenEditor">↗ ' + (am ? "Final Video Editor ክፈት" : "Open Final Video Editor") + '</button><a class="button button-ghost" href="https://raw.githubusercontent.com/antenehemasresha4-rgb/antenehe-ai-studio/feature/platinum-film-studio-v1/kaggle/antenehe_film_factory.ipynb" target="_blank" rel="noopener noreferrer">↓ Download Kaggle Notebook</a><a class="button button-ghost" href="https://www.kaggle.com/code" target="_blank" rel="noopener noreferrer">Open Kaggle ↗</a></div>' +
    '<p class="tiny" id="kaggleBridgeStatus">' + (am ? "የKaggle ውጤት final.mp4 እንደሚወርድ ካደረግክ በኋላ Final Video Editor → Add media በመጠቀም ወደ Studio አስገባ።" : "After downloading final.mp4 from Kaggle, open Final Video Editor and use Add media to import it.") + '</p></section>';
}

export function bindKaggleBridge(root, { language = "am", project, onOpenEditor, toast = () => {} }) {
  const exportButton = root.querySelector("#kaggleExport");
  const editorButton = root.querySelector("#kaggleOpenEditor");
  const status = root.querySelector("#kaggleBridgeStatus");
  if (exportButton) exportButton.onclick = async () => {
    exportButton.disabled = true;
    if (status) status.textContent = language === "am" ? "የProject package እየተዘጋጀ ነው…" : "Preparing project package…";
    try {
      const result = await exportKaggleProject(project);
      if (status) status.textContent = (language === "am" ? "ZIP ተዘጋጅቷል፦ " : "Package created: ") + result.filename + " · " + (result.bytes / 1048576).toFixed(2) + " MB";
      toast(language === "am" ? "Kaggle Project ZIP ወርዷል።" : "Kaggle project ZIP downloaded.");
    } catch (error) {
      if (status) status.textContent = (language === "am" ? "Export አልተሳካም፦ " : "Export failed: ") + (error?.message || String(error));
      toast(language === "am" ? "ZIP Export አልተሳካም።" : "ZIP export failed.");
    } finally {
      exportButton.disabled = false;
    }
  };
  if (editorButton) editorButton.onclick = () => onOpenEditor?.();
}
