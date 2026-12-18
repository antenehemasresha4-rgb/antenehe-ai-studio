import { APP_VERSION, serializeProject, safeFilename, buildFountain, buildShotCsv, buildSrt, buildVtt } from "./core.js";
import { createFilmRenderPlan, buildFilmRenderPlanCsv, DEFAULT_FEATURE_DURATION_MINUTES, DEFAULT_SHOT_DURATION_SECONDS } from "./film-render-plan.js";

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
        item.prompt || item.visual || "",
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
  const rows = [["scene_id", "scene", "speaker", "voice_type", "text_am", "start", "end", "notes"]];
  const subtitleQueues = new Map();
  for (const subtitle of project.records?.subtitles || []) {
    const key = JSON.stringify([String(subtitle.sceneId || ""), String(subtitle.text || "").trim()]);
    if (!subtitleQueues.has(key)) subtitleQueues.set(key, []);
    subtitleQueues.get(key).push(subtitle);
  }
  for (const cue of project.records?.soundCues || []) {
    const type = String(cue.type || "").toLowerCase();
    if (!["dialogue", "adr", "voiceover", "narration"].includes(type)) continue;
    const text = String(cue.text || cue.cue || "").trim();
    const scene = (project.scenes || []).find(item => item.id === cue.sceneId);
    const subtitleKey = JSON.stringify([String(cue.sceneId || ""), text]);
    const subtitle = subtitleQueues.get(subtitleKey)?.shift();
    rows.push([
      cue.sceneId || "", scene?.name || cue.scene || "", cue.speaker || "",
      cue.type || "", text, subtitle?.start || "", subtitle?.end || "", cue.notes || ""
    ]);
  }
  return csv(rows);
}

export function buildCharacterBibleCsv(project) {
  const rows = [["name", "role", "appearance", "wardrobe", "personality", "arc", "voice"]];
  for (const character of project.records?.characters || []) {
    rows.push([
      character.name || "", character.role || "", character.appearance || "",
      character.wardrobe || "", character.personality || "", character.arc || "",
      character.voice || ""
    ]);
  }
  return csv(rows);
}

export function buildLocationBibleCsv(project) {
  const rows = [["name", "district", "kind", "time", "art_direction", "props", "notes"]];
  for (const location of project.records?.locations || []) {
    rows.push([
      location.name || "", location.district || "", location.kind || "",
      location.time || "", location.art || "", location.props || "", location.notes || ""
    ]);
  }
  return csv(rows);
}

export function buildFilmBibleJson(project) {
  return JSON.stringify({
    projectId: String(project.id || ""),
    title: String(project.title || "Untitled film"),
    genre: project.genre || "",
    format: project.format || "",
    language: project.language || "am",
    logline: project.logline || "",
    premise: project.premise || "",
    synopsis: project.synopsis || "",
    theme: project.theme || "",
    acts: Array.isArray(project.acts) ? project.acts : [],
    characters: project.records?.characters || [],
    locations: project.records?.locations || [],
    visualStyle: project.visualStyle || {
      look: "Ethiopian cinematic realism; natural skin tones; restrained teal and amber grade; 35mm film texture; authentic locations; motivated practical light.",
      continuity: "Keep each character's face, age, hair, wardrobe, key props and screen direction consistent across all shots.",
      exclusions: "No captions, visible text, subtitles, logos, watermarks or unintended extra characters."
    }
  }, null, 2);
}

export function makeKaggleManifest(project) {
  const renderPlan = createFilmRenderPlan(project);
  return {
    packageFormat: "antenehe-kaggle-film-project",
    packageVersion: 2,
    studioVersion: APP_VERSION,
    projectId: String(project.id || ""),
    projectTitle: String(project.title || "Untitled film"),
    projectSchemaVersion: Number(project.schemaVersion || 1),
    language: project.language || "am",
    genre: project.genre || "",
    targetDurationMinutes: renderPlan.targetDurationMinutes,
    targetShotDurationSeconds: renderPlan.shotDurationSeconds,
    renderPlan: "render-plan.json",
    renderPlanCsv: "render-plan.csv",
    renderPlanReady: renderPlan.readyForFullDuration,
    requiredStoryboardShots: renderPlan.requiredShots,
    availableStoryboardShots: renderPlan.availableStoryboardShots,
    projectJson: "project.json",
    screenplay: "screenplay.fountain",
    storyboardPrompts: "storyboard-prompts.csv",
    filmBible: "film-bible.json",
    characterBible: "character-bible.csv",
    locationBible: "location-bible.csv",
    videoPipeline: "Wan-AI/Wan2.1-T2V-1.3B-Diffusers (Kaggle fallback); LTX-2.5 hosted ZeroGPU (primary)",
    voicePipeline: "gabar-tech/chatterbox-amharic (CC-BY-SA-4.0 adapter) + ResembleAI/chatterbox (MIT base); attribution required; default voice or consented reference",
    voiceLines: "voice-lines.csv",
    shots: "shots.csv",
    subtitlesSrt: "subtitles.srt",
    subtitlesVtt: "subtitles.vtt",
    containsSourceMedia: false,
    notes: [
      "This package contains project data and production prompts, not local media binaries.",
      "Source files remain on the user's device and must be added separately to Kaggle as a private dataset if required.",
      "Use English generation_prompt values for Wan2.1; Amharic dialogue and subtitles remain UTF-8 and are synthesized separately with Chatterbox Amharic. Include its CC-BY-SA attribution; only use voice references with informed consent.",
      "The film and character bibles provide visual-continuity context. Optional reference images must be attached separately as a private Kaggle Dataset."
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
  const renderPlan = createFilmRenderPlan(project);
  zip.file(folder + "/manifest.json", JSON.stringify(makeKaggleManifest(project), null, 2));
  zip.file(folder + "/render-plan.json", JSON.stringify(renderPlan, null, 2));
  zip.file(folder + "/render-plan.csv", buildFilmRenderPlanCsv(renderPlan));
  zip.file(folder + "/project.json", serializeProject(project));
  zip.file(folder + "/screenplay.fountain", buildFountain(project));
  zip.file(folder + "/storyboard-prompts.csv", buildStoryboardCsv(project));
  zip.file(folder + "/film-bible.json", buildFilmBibleJson(project));
  zip.file(folder + "/character-bible.csv", buildCharacterBibleCsv(project));
  zip.file(folder + "/location-bible.csv", buildLocationBibleCsv(project));
  zip.file(folder + "/voice-lines.csv", buildVoiceLinesCsv(project));
  zip.file(folder + "/shots.csv", buildShotCsv(project));
  zip.file(folder + "/subtitles.srt", buildSrt(project));
  zip.file(folder + "/subtitles.vtt", buildVtt(project));
  zip.file(folder + "/README-AM.md", [
    "# Antenehe AI STUDIO — Kaggle Film Package",
    "",
    "1. Download kaggle/antenehe_film_factory.ipynb from the Antenehe GitHub repository and import it into Kaggle.",
    "2. Upload this ZIP as a Kaggle Dataset and attach it to that notebook.",
    "3. Enable GPU and Internet in Notebook Settings; start with the default 3-shot validation run.",
    "4. Review every Amharic prompt, voice line and generated clip before the final render.",
    "5. Keep TTS-ATTRIBUTION.md with your delivery; Chatterbox Amharic uses a CC-BY-SA-4.0 adapter over an MIT base.",
    "6. Use character voice references only when the speaker has given informed consent.",
    "7. Download the result ZIP. Import final.mp4 into Antenehe AI STUDIO's Final Video Editor.",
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
  const characterCount = (project.records?.characters || []).length;
  const defaultTarget = Math.max(DEFAULT_FEATURE_DURATION_MINUTES, Number(project.targetDurationMinutes || DEFAULT_FEATURE_DURATION_MINUTES));
  const defaultShot = Number(project.targetShotDurationSeconds || DEFAULT_SHOT_DURATION_SECONDS);
  const renderPlan = createFilmRenderPlan(project, { targetDurationMinutes: defaultTarget, shotDurationSeconds: defaultShot });
  const notebookUrl = "https://raw.githubusercontent.com/antenehemasresha4-rgb/antenehe-ai-studio/ux/smart-simple-studio-v0-14-0/kaggle/antenehe_film_factory.ipynb";
  const sourceUrl = "https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/tree/ux/smart-simple-studio-v0-14-0/kaggle";
  const kaggleUrl = "https://www.kaggle.com/code/new";
  const title = "Kaggle Film Factory";
  const description = am
    ? "የStudio ፕሮጀክትህን ወደ Kaggle GPU አስገባ፤ Wan2.1 1.3B በ16fps ትዕይንት በትዕይንት ያመነጫል፣ Chatterbox Amharic የአማርኛ ውይይትን በትዕይንቱ ውስጥ ያስቀምጣል፣ FFmpeg MP4 master ያዘጋጃል። ይህ frame-accurate lip-sync አይደለም።"
    : "Send your Studio project to Kaggle GPU; Wan2.1 1.3B renders shot-by-shot at 16 fps; Chatterbox Amharic dialogue is placed within its scene and FFmpeg assembles the MP4 master. This is not frame-accurate lip-sync.";
  return '<section class="panel" id="kaggleBridge"><div class="panel-head"><h2>▣ ' + title + '</h2><span class="tag good">GPU production</span></div>' +
    '<p>' + description + '</p>' +
    '<div class="grid grid-4">' +
    '<div class="stat-card"><div class="stat-label">' + (am ? "ትዕይንቶች" : "Scenes") + '</div><div class="stat-value">' + sceneCount + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">' + (am ? "Storyboard frames" : "Storyboard frames") + '</div><div class="stat-value">' + storyboardCount + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">' + (am ? "ገጸ ባህሪያት" : "Characters") + '</div><div class="stat-value">' + characterCount + '</div></div>' +
    '<div class="stat-card"><div class="stat-label">Video model</div><div class="stat-value" style="font-size:16px">Wan2.1 1.3B</div><div class="stat-foot">832×480 · 16 FPS</div></div></div>' +
    '<div class="notice info">' + (am
      ? "የProject ZIP ውስጥ screenplay፣ shot prompts፣ character/location bible፣ voice lines እና subtitles ይካተታሉ። የስልክህ የሚዲያ ፋይሎች አይጫኑም፤ reference images ካሉ በተለየ Kaggle Dataset አያይዝ።"
      : "The ZIP includes screenplay, shot prompts, character/location bibles, voice lines and subtitles. Local media is not embedded; attach reference images separately as a private Kaggle Dataset.") + '</div>' +
    '<div class="notice warn">' + (am
      ? "Chatterbox Amharic የCC-BY-SA-4.0 adapter እና MIT base ይጠቀማል፤ TTS-ATTRIBUTION.md በdelivery ውስጥ አቆይ። Voice cloning ለማድረግ የድምፅ ባለቤቱ ግልጽ ፈቃድ ያስፈልጋል።"
      : "Chatterbox Amharic uses a CC-BY-SA-4.0 adapter over an MIT base; keep TTS-ATTRIBUTION.md with the delivery. Voice cloning requires the speaker's informed consent.") + '</div>' +
    '<div class="panel" id="featureFilmPlan"><div class="panel-head"><h3>' + (am ? "የFeature Film የምርት እቅድ" : "Feature-film production plan") + '</h3><span class="tag info">15 min target</span></div><div class="field-grid"><div class="field"><label for="kaggleTargetMinutes">' + (am ? "የፊልም ርዝመት (ደቂቃ)" : "Target runtime (minutes)") + '</label><input id="kaggleTargetMinutes" type="number" min="1" max="180" step="1" value="' + defaultTarget + '"></div><div class="field"><label for="kaggleShotSeconds">' + (am ? "የአንድ shot ርዝመት (ሰከንድ)" : "Seconds per generated shot") + '</label><select id="kaggleShotSeconds"><option value="2" ' + (defaultShot===2?"selected":"") + '>2 sec</option><option value="5" ' + (defaultShot===5?"selected":"") + '>5 sec</option><option value="10" ' + (defaultShot===10?"selected":"") + '>10 sec</option></select></div></div><div class="notice ' + (renderPlan.readyForFullDuration ? "good" : "warn") + '" id="kagglePlanStatus"></div><p class="tiny">' + (am ? "ለ15 ደቂቃ ፊልም በ5 ሰከንድ/shot 180 የተለያዩ English generation prompts ያስፈልጋሉ። አንድ prompt በመድገም ጊዜ አንሙላም።" : "A 15-minute film at 5 seconds per shot requires 180 distinct English generation prompts. Repeating a prompt does not count as real coverage.") + '</p></div>' +
    '<div class="tool-card"><h3>' + (am ? "የምርት ሂደት" : "Production pipeline") + '</h3><p>Wan2.1 T2V 1.3B · 832×480 · 16 FPS · resumable shot checkpoints · Chatterbox Amharic TTS.</p><p>' +
    (am ? "የመጀመሪያ ሩጫ፦ 2 shots እና 45 ደቂቃ ገደብ። ከሙከራ በኋላ Notebook ውስጥ MAX_SHOTS እና RUN_BUDGET_MINUTES አስተካክል።" : "First run: 2 shots with a 45-minute budget. After validation, adjust MAX_SHOTS and RUN_BUDGET_MINUTES in the notebook.") +
    '</p></div>' +
    '<div class="form-actions"><button class="button" type="button" id="kaggleExport">↓ ' + (am ? "Project ZIP አውርድ" : "Export project ZIP") + '</button>' +
    '<a class="button button-ghost" id="kaggleNotebookDownload" href="' + notebookUrl + '" target="_blank" rel="noopener">↓ ' + (am ? "Kaggle Notebook አውርድ" : "Download Kaggle Notebook") + '</a>' +
    '<a class="button button-ghost" href="' + kaggleUrl + '" target="_blank" rel="noopener">↗ Kaggle</a>' +
    '<a class="button button-ghost" href="' + sourceUrl + '" target="_blank" rel="noopener">GitHub source ↗</a>' +
    '<button class="button button-ghost" type="button" id="kaggleOpenEditor">Final Video Editor ↗</button></div>' +
    '<div class="notice">' + (am
      ? "የKaggle quota በaccount ውስጥ እንደሚታየው ተጠቀም፤ AI Benchmarks የ$10/$100 መለያዎች በዚህ Notebook አይጠቀሙም።"
      : "Use the GPU balance shown in your Kaggle account. The Kaggle AI Benchmark dollar balances are not used by this notebook.") + '</div>' +
    '<p class="tiny" id="kaggleBridgeStatus">' + (am
      ? "ደረጃ፦ 1) ZIP እና Notebook አውርድ። 2) Kaggle → Create → New Notebook → Import Notebook። 3) ZIP-ን Add Input አድርግ። 4) GPU + Internet አብራና ሩጫውን ጀምር።"
      : "Steps: download the ZIP and notebook; Kaggle → Create → New Notebook → Import Notebook; attach the ZIP as an input dataset; enable GPU + Internet; run the notebook.") + '</p></section>';
}
export function bindKaggleBridge(root, { language = "am", project, onOpenEditor, toast = () => {} }) {
  const exportButton = root.querySelector("#kaggleExport");
  const editorButton = root.querySelector("#kaggleOpenEditor");
  const status = root.querySelector("#kaggleBridgeStatus");
  const targetInput = root.querySelector("#kaggleTargetMinutes");
  const shotInput = root.querySelector("#kaggleShotSeconds");
  const planStatus = root.querySelector("#kagglePlanStatus");
  const refreshPlan = () => {
    if (!targetInput || !shotInput || !planStatus) return;
    try {
      const plan = createFilmRenderPlan(project, { targetDurationMinutes: Number(targetInput.value), shotDurationSeconds: Number(shotInput.value) });
      planStatus.className = "notice " + (plan.readyForFullDuration ? "good" : "warn");
      planStatus.textContent = language === "am"
        ? `የተዘጋጁ prompts: ${plan.availableStoryboardShots} / ${plan.requiredShots} · የሚሸፍነው: ${plan.plannedDurationMinutes} ደቂቃ · የቀሩ: ${plan.missingShots} shots`
        : `Distinct prompts: ${plan.availableStoryboardShots} / ${plan.requiredShots} · Covered runtime: ${plan.plannedDurationMinutes} min · Missing: ${plan.missingShots} shots`;
    } catch (error) { planStatus.className = "notice warn"; planStatus.textContent = error.message; }
  };
  targetInput?.addEventListener("input", refreshPlan);
  shotInput?.addEventListener("change", refreshPlan);
  refreshPlan();
  if (exportButton) exportButton.onclick = async () => {
    exportButton.disabled = true;
    if (status) status.textContent = language === "am" ? "የProject package እየተዘጋጀ ነው…" : "Preparing project package…";
    try {
      const exportProject = { ...project, targetDurationMinutes: Number(targetInput?.value || DEFAULT_FEATURE_DURATION_MINUTES), targetShotDurationSeconds: Number(shotInput?.value || DEFAULT_SHOT_DURATION_SECONDS) };
      const result = await exportKaggleProject(exportProject);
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
