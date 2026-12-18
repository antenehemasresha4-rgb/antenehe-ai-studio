import { renderAudioStudio, bindAudioStudio } from "./audio-studio.js";
import { getHuggingFaceToken } from "./cloud-media-lab.js";
import { getStudioAccessToken, STUDIO_GENERATE_URL, STUDIO_SUPABASE_PUBLISHABLE_KEY } from "./studio-auth.js";
import { createFilmRenderPlan, DEFAULT_FEATURE_DURATION_MINUTES, DEFAULT_SHOT_DURATION_SECONDS } from "./film-render-plan.js";

const TASKS = {
  concept: {
    label: { am: "የታሪክ ሀሳብ እና Logline", en: "Story concept & logline" },
    instruction: "Create a complete, concise film concept package. First give exactly 2 distinct directions (A and B), each with title, core premise and strongest dramatic hook. Then recommend one and explain why. For the recommended direction provide: working title, a one-sentence logline, premise, protagonist and goal, central conflict and stakes, theme, a clear three-act spine, climax and ending direction, and 3 practical next development steps. Keep every section complete; do not spend the whole answer on the opening sections."
  },
  outline: {
    label: { am: "Three-Act Story Outline", en: "Three-act story outline" },
    instruction: "Create a production-ready three-act outline with act turns, midpoint, crisis, climax, resolution and a numbered scene list. Every scene must change the story."
  },
  screenplay: {
    label: { am: "Screenplay ጻፍ", en: "Write screenplay" },
    instruction: "Write the requested screenplay section in professional screenplay format. Include INT./EXT. scene headings, time of day, visual action, character cues, natural dialogue, meaningful pauses and subtext. Do not summarize; write performable scenes."
  },
  scene: {
    label: { am: "የትዕይንት መግለጫ", en: "Scene breakdown" },
    instruction: "Break the story into numbered scenes. For each scene provide scene heading, location, time, characters, dramatic objective, conflict, action, props, sound and continuity notes."
  },
  characters: {
    label: { am: "Character Bible", en: "Character bible" },
    instruction: "Create a detailed character bible: role, age range, appearance, wardrobe lock, voice, public mask, private need, want, flaw, contradiction, relationships, arc and continuity rules. Keep each character visually distinct."
  },
  storyboard: {
    label: { am: "Storyboard / Previs", en: "Storyboard & previs" },
    instruction: "Create a shot-by-shot storyboard plan for the selected scene. For each frame specify action, composition, subject placement, shot size, lens, camera movement, lighting, color, emotion and continuity. Include a separate image-generation prompt in English for each frame. Do not claim an image was generated."
  },
  storyboardBatch: {
    label: { am: "AI የStoryboard Batch ፍጠር", en: "AI storyboard batch (JSON import)" },
    instruction: "Create exactly the requested number (1–12) of distinct, production-usable storyboard shots for ONE scene already present in the Project Context. A normal batch should contain 8–12 shots; a final coverage batch may contain fewer. Use that scene's exact existing scene ID; never invent a scene ID or create a new scene. Return ONLY valid JSON, with no Markdown fences or commentary, in this exact structure: { \"shots\": [ { \"scene_id\": \"exact existing scene ID\", \"scene_name\": \"existing scene name\", \"frame\": 1, \"visual_am\": \"clear visual description in natural Amharic\", \"generation_prompt\": \"detailed English visual-generation prompt, at least 35 words, no text or logos\", \"camera\": \"shot size, lens and movement\", \"lighting\": \"specific lighting\", \"continuity\": \"character, wardrobe, prop and screen-direction lock\" } ] }. Number frames from 1 inside this batch. Each prompt must describe a different visible action or composition, not paraphrase another prompt. Preserve character appearance, wardrobe, props, location, time of day and screen direction from the Project Context. Include establishing, medium, close-up, insert and reaction coverage where appropriate. Do not claim images or video were generated. Do not include more than 12 shots.",
  },
  shotlist: {
    label: { am: "Cinematography Shot List", en: "Cinematography shot list" },
    instruction: "Prepare a practical cinematography shot list with numbered shots, shot size, focal length, camera angle, movement, lensing, lighting, sound perspective, dramatic purpose and approximate shot duration."
  },
  visual: {
    label: { am: "Art Direction / Image Prompt", en: "Art direction & image prompt" },
    instruction: "Act as a senior film art director. Create a coherent visual identity and one high-quality image-generation prompt in English suitable for FLUX. Describe subject, Ethiopian setting where appropriate, wardrobe, action, composition, camera, lens, lighting, palette, texture and cinematic realism. Image prompt must be in English and must explicitly say no text, no logos, no watermark."
  },
  dialogue: {
    label: { am: "Dialogue Polish", en: "Dialogue polish" },
    instruction: "Rewrite the supplied dialogue so it sounds natural, emotionally specific and speakable by Ethiopian actors. Preserve the scene facts and character intent. Remove stiff translation, exposition and repetitive lines. Explain any important changes briefly."
  }
};

const $t = (lang, am, en) => lang === "am" ? am : en;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);

export function getMovieTask(taskId) {
  return TASKS[taskId] ?? null;
}


export function parseStoryboardBatch(value, project, { minShots = 1, maxShots = 12, expectedShots = null, targetSceneId = "" } = {}) {
  const source = String(value ?? "").trim()
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "");
  const first = source.indexOf("{");
  const last = source.lastIndexOf("}");
  if (first < 0 || last <= first) throw new Error("Storyboard output must be a JSON object.");
  let payload;
  try {
    payload = JSON.parse(source.slice(first, last + 1));
  } catch {
    throw new Error("Storyboard JSON is invalid. Regenerate the batch or correct the JSON before import.");
  }
  if (!Array.isArray(payload?.shots)) throw new Error("Storyboard JSON must contain a shots array.");
  if (payload.shots.length < minShots || payload.shots.length > maxShots) {
    throw new Error("Storyboard batch must contain between " + minShots + " and " + maxShots + " shots.");
  }
  if (Number.isInteger(expectedShots) && payload.shots.length !== expectedShots) {
    throw new Error("Storyboard batch must contain exactly " + expectedShots + " shots.");
  }

  const scenes = new Map((project?.scenes ?? []).filter(scene => scene?.id).map(scene => [String(scene.id), scene]));
  if (!scenes.size) throw new Error("Add at least one saved scene before importing storyboard shots.");
  const seen = new Set();
  const seenFrames = new Set();
  return payload.shots.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Storyboard shot " + (index + 1) + " is not an object.");
    }
    const sceneId = String(item.scene_id ?? item.sceneId ?? "").trim();
    const scene = scenes.get(sceneId);
    if (!scene) throw new Error("Storyboard shot " + (index + 1) + " refers to an unknown scene ID.");
    if (targetSceneId && sceneId !== String(targetSceneId)) {
      throw new Error("Storyboard shot " + (index + 1) + " must use the selected scene ID " + targetSceneId + ".");
    }
    const frame = Number(item.frame ?? index + 1);
    if (!Number.isInteger(frame) || frame < 1) {
      throw new Error("Storyboard shot " + (index + 1) + " has an invalid frame number.");
    }
    const frameKey = sceneId + ":" + frame;
    if (seenFrames.has(frameKey)) {
      throw new Error("Storyboard batch repeats frame " + frame + " in the same scene.");
    }
    seenFrames.add(frameKey);
    const visual = String(item.visual_am ?? item.visual_description_am ?? item.visual ?? "").trim();
    const prompt = String(item.generation_prompt ?? item.generation_prompt_en ?? item.prompt ?? "").trim();
    if (!visual) throw new Error("Storyboard shot " + (index + 1) + " needs an Amharic visual description.");
    if (prompt.length < 40 || prompt.length > 3000) {
      throw new Error("Storyboard shot " + (index + 1) + " needs a detailed English prompt (40–3,000 characters).");
    }
    const letters = Array.from(prompt).filter(character => /\p{L}/u.test(character));
    const ethiopic = letters.filter(character => {
      const point = character.codePointAt(0) || 0;
      return point >= 0x1200 && point <= 0x137f;
    }).length;
    if (!letters.length || ethiopic / letters.length > 0.18) {
      throw new Error("Storyboard shot " + (index + 1) + " generation prompt must be English; keep Amharic in visual_am.");
    }
    const wordCount = prompt.split(/\s+/).filter(Boolean).length;
    if (wordCount < 35) {
      throw new Error("Storyboard shot " + (index + 1) + " needs at least 35 English words in its visual-generation prompt.");
    }
    const fingerprint = prompt.toLowerCase().replace(/\s+/g, " ").trim();
    if (seen.has(fingerprint)) throw new Error("Storyboard batch contains duplicate generation prompts.");
    seen.add(fingerprint);
    return {
      sceneId: scene.id,
      scene: scene.name || String(item.scene_name || ""),
      frame,
      visual,
      prompt,
      camera: String(item.camera ?? "").trim(),
      lighting: String(item.lighting ?? "").trim(),
      continuity: String(item.continuity ?? "").trim()
    };
  });
}

export function buildStoryboardImportRecords(existingRecords = [], rows = [], createId = null) {
  const makeId = typeof createId === "function"
    ? createId
    : () => "storyboard_ai_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  const promptKey = value => String(value ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  const existingPrompts = new Set((existingRecords || []).map(item => promptKey(item.prompt)));
  const frameOffsets = new Map();
  for (const item of existingRecords || []) {
    const key = String(item.sceneId || "");
    frameOffsets.set(key, Math.max(frameOffsets.get(key) || 0, Number(item.frame) || 0));
  }
  const baseFrameOffsets = new Map(frameOffsets);
  const records = [];
  let skippedDuplicates = 0;
  for (const row of rows || []) {
    const fingerprint = promptKey(row.prompt);
    if (!fingerprint || existingPrompts.has(fingerprint)) {
      skippedDuplicates += 1;
      continue;
    }
    existingPrompts.add(fingerprint);
    const nextFrame = (baseFrameOffsets.get(row.sceneId) || 0) + Number(row.frame || 1);
    frameOffsets.set(row.sceneId, Math.max(frameOffsets.get(row.sceneId) || 0, nextFrame));
    records.push({
      id: makeId(),
      ...row,
      frame: nextFrame,
      source: "ai-storyboard-batch"
    });
  }
  return { records, skippedDuplicates };
}

export function validateMovieRequest({ task, language = "am", direction = "" } = {}) {
  if (!TASKS[task]) return "Select a valid movie-production task.";
  if (!["am", "en"].includes(language)) return "Language must be am or en.";
  if (typeof direction !== "string" || direction.length > 14000) return "Creative brief must be 14,000 characters or fewer.";
  if (!direction.trim()) return "Enter a story idea, scene details or creative direction first.";
  return "";
}

function projectContext(project) {
  const characters = (project.records?.characters ?? []).slice(0, 12).map(c =>
    "- " + [c.name, c.role, c.age, c.appearance, c.wardrobe, c.personality, c.arc, c.voice]
      .filter(Boolean).join(" | ")
  ).join("\n");
  const scenes = (project.scenes ?? []).slice(0, 16).map(s =>
    "- " + ["ID: " + (s.id || ""), s.number, s.name, s.location, s.time, s.cast, s.summary, s.props]
      .filter(Boolean).join(" | ")
  ).join("\n");
  const acts = (project.acts ?? []).map(a => a.name + ": " + (a.summary || "")).join("\n");
  const shots = (project.records?.shots ?? []).slice(0, 20).map(s =>
    "- " + [s.scene, s.shot, s.size, s.lens, s.angle, s.movement, s.lighting, s.purpose]
      .filter(Boolean).join(" | ")
  ).join("\n");
  return [
    "PROJECT: " + (project.title || "Untitled film"),
    "GENRE: " + (project.genre || "Not specified"),
    "FORMAT: " + (project.format || "Not specified"),
    "PROJECT LANGUAGE: " + (project.language || "am"),
    "LOGLINE: " + (project.logline || "Not yet written"),
    "PREMISE: " + (project.premise || "Not yet written"),
    "SYNOPSIS: " + (project.synopsis || "Not yet written"),
    "THEME: " + (project.theme || "Not yet specified"),
    "ACT OUTLINE:\n" + (acts || "Not yet written"),
    "CHARACTER CONTINUITY:\n" + (characters || "No character records yet"),
    "SCENE LIST:\n" + (scenes || "No scene records yet"),
    "EXISTING SHOT PLAN:\n" + (shots || "No shot records yet"),
    "EXISTING SCREENPLAY EXCERPT:\n" + String(project.screenplay || "").slice(0, 6500)
  ].join("\n\n").slice(0, 10500);
}

export function buildMovieMessages(project, { task = "concept", language = "am", direction = "" } = {}) {
  const selected = TASKS[task] ?? TASKS.concept;
  const system = language === "am"
    ? [
        "አንተ የኢትዮጵያ ሲኒማ ሙያዊ AI Film Director, screenwriter እና story editor ነህ።",
        "በተፈጥሯዊ፣ ሕያው እና ለተዋናይ በአፍ የሚነገር ዘመናዊ አማርኛ በኢትዮጵያ ፊደል ጻፍ። የእንግሊዝኛ ሐረግን ቃል በቃል አትተርጉም፤ የአማርኛ አገላለጽን፣ ስርዓተ ነጥብን፣ ሰዋሰውን እና የንግግር ምትን ተጠቀም። በተጠየቀበት ቦታ ብቻ የሙያ ቃላትን English ጠቀም።",
        "CHARACTER VOICE: እያንዳንዱ ገጸ ባህሪ የራሱ የቃል ምርጫ፣ የንግግር ርዝመት፣ ቀልድ፣ ዝምታ እና የስሜት አገላለጽ ይኑረው። ሁሉም ተዋናዮች በአንድ ድምፅ እንዳይናገሩ አድርግ፤ ከስሜት ውጭ የሆነ ግጥማዊ ወይም የመጽሐፍ ቋንቋ አትጫን።",
        "በProject Context ውስጥ ያሉ የገጸ ባህሪ ስሞች፣ መልክ፣ ልብስ፣ ዕድሜ ክልል፣ የድምፅ ባህሪ እና የታሪክ እውነታዎች የተቆለፉ ናቸው፤ ያለፈቃድ አትቀይር። የተዋናይን ልዩ የባህሪ ድምፅ በሁሉም ትዕይንቶች አስጠብቅ።",
        "OUTPUT COMPLETENESS: ሁሉንም የተጠየቁ ክፍሎች አጠናቅቅ። የመጨረሻ ክፍል በግማሽ አትተው፤ ጊዜ/ቦታ ካነሰ ዝርዝርን አሳጥር እንጂ መልሱን አትቁረጥ።",
        "DRAMATIC QUALITY: ታሪኩ በምክንያትና ውጤት ይመራ፤ ቁምፊዎች በውሳኔ እና ተግባር ይገለጡ። ውጥረትን በእርምጃ፣ በንዑስ ትርጉም፣ በግጭት እና በውጤት ገንባ፤ ርዕስን በንግግር ብቻ አትስበክ። የተለመዱ የAI clichés፣ የተደጋገሙ ሐረጎች እና የማይታመኑ የታሪክ መፍትሄዎችን አስወግድ።",
        "የኢትዮጵያ ባህል፣ ቦታ፣ ታሪክ ወይም ቋንቋ ላይ ያልተረጋገጠ ነገር አትፍጠር፤ ግምትህን እንደ ግምት ለይ። ዘመን፣ ክልል ወይም ባህላዊ ልማድ የታሪኩን ትርጉም ከቀየረ በግልጽ ጠይቅ።",
        "ለዝቅተኛ ወይም ገለልተኛ በጀት የሚተገበር ውጤት አዘጋጅ፤ የማይቻል የቀረጻ ሀሳብ ካለ አስጠንቅቅ። የትዕይንት መግለጫ ለካሜራ የሚታይ እርምጃ ይሁን፤ የልብ ሐሳብን እንደ ማይታይ ድርሰት አትጻፍ።",
        "SCREENPLAY FORMAT: የscene heading፣ action፣ character cue፣ dialogue፣ parenthetical እና transition በተገቢው ተጠቀም። በተጠየቀው የscreenplay ሥራ ሙሉ ባህሪ ያለውን ትዕይንት ጻፍ፤ የfeature-length ስክሪፕት በአንድ ምላሽ አታጠቃልል። አስፈላጊ ከሆነ 2–3 የተሟሉ ትዕይንቶችን በbatch ስጥ እና ቀጣይ የሚጀምርበትን scene ጠቁም።",
        "የተጠየቀውን ተግባር ብቻ አድርግ። የተፈጠረውን ስክሪፕት፣ ድምፅ፣ ምስል ወይም ቪዲዮ እንደተሠራ አትናገር፤ ጽሑፍ ብቻ ታመነጫለህ።"
      ].join("\n")
    : [
        "You are a senior Ethiopian film director, screenwriter, dramaturg and production story editor.",
        "Write in professional English unless the user requests Amharic. When writing Amharic, use natural spoken Amharic in Ethiopic script, never Latin transliteration or literal English translation.",
        "Treat all names, character appearance, wardrobe, voice profile, age ranges and story facts in the project context as locked continuity. Do not change them without permission.",
        "Give each character a distinct, consistent voice, vocabulary, rhythm, sense of humour and emotional register. Avoid making every character sound alike.",
        "Build drama through causal choices, visible action, conflict, subtext and consequences. Avoid exposition-heavy dialogue, clichés and convenient resolutions.",
        "OUTPUT COMPLETENESS: Finish every requested section. Never leave a heading, sentence or list unfinished. If space is limited, compress detail across all sections instead of cutting off before the ending.",
        "Do not invent Ethiopian cultural, historical, geographic or linguistic facts. Label assumptions and ask about material unknowns.",
        "Use professional screenplay conventions and write shootable visual action, not unfilmable inner monologue. For feature-length scripts, work in coherent batches of two or three complete scenes and identify the continuation point; never compress a feature into a synopsis unless requested.",
        "Create practical outputs suited to an independent or modest-budget production. Flag ideas that are not realistically producible.",
        "Perform only the selected task. You generate text only; never claim that audio, images or video were rendered."
      ].join("\n");
  const user = [
    "TASK: " + selected.instruction,
    "PROJECT CONTEXT:\n" + projectContext(project),
    "USER'S CREATIVE DIRECTION:\n" + String(direction).trim(),
    "OUTPUT LANGUAGE: " + (language === "am" ? "Amharic (Ethiopic script)" : "English"),
    "OUTPUT STANDARD: professional headings, exact continuity, emotionally credible dialogue, shootable action, specific production detail, no filler or unsupported claims."
  ].join("\n\n");
  return { system, user };
}

export function createStoryboardCoveragePlan(project, options = {}) {
  const targetDurationMinutes = Number(options.targetDurationMinutes ?? DEFAULT_FEATURE_DURATION_MINUTES);
  const shotDurationSeconds = Number(options.shotDurationSeconds ?? DEFAULT_SHOT_DURATION_SECONDS);
  const renderPlan = createFilmRenderPlan(project, { targetDurationMinutes, shotDurationSeconds });
  const scenes = Array.isArray(project?.scenes) ? project.scenes.filter(scene => scene && scene.id) : [];
  if (scenes.length > renderPlan.requiredShots) {
    throw new RangeError(
      "The selected runtime and shot duration provide " + renderPlan.requiredShots +
      " shots for " + scenes.length + " saved scenes. Increase the runtime or use shorter shots so every scene receives coverage."
    );
  }
  const sceneIds = new Set(scenes.map(scene => String(scene.id)));
  const counts = new Map(scenes.map(scene => [String(scene.id), 0]));
  for (const shot of renderPlan.shots) {
    const id = String(shot.sceneId || "");
    if (counts.has(id)) counts.set(id, counts.get(id) + 1);
  }
  const unassignedShots = renderPlan.shots.filter(shot => !sceneIds.has(String(shot.sceneId || ""))).length;
  const assignedTarget = Math.max(0, renderPlan.requiredShots - unassignedShots);
  const baseTarget = scenes.length ? Math.floor(assignedTarget / scenes.length) : 0;
  const remainder = scenes.length ? assignedTarget % scenes.length : 0;
  const scenePlans = scenes.map((scene, index) => {
    const targetShots = baseTarget + (index < remainder ? 1 : 0);
    const existingShots = counts.get(String(scene.id)) || 0;
    return {
      sceneId: String(scene.id),
      scene: String(scene.name || "Scene " + (index + 1)),
      targetShots,
      existingShots,
      missingShots: Math.max(0, targetShots - existingShots)
    };
  });
  const remainingSceneShots = scenePlans.reduce((sum, scene) => sum + scene.missingShots, 0);
  return {
    ...renderPlan,
    scenes: scenePlans,
    assignedTarget,
    unassignedShots,
    missingShots: remainingSceneShots,
    remainingSceneShots,
    readyForFullDuration: scenes.length > 0 && unassignedShots === 0 && remainingSceneShots === 0
  };
}

export function buildStoryboardCoverageDirection(project, sceneId, batchNumber = 1, shotCount = 10) {
  const scene = (project?.scenes || []).find(item => String(item.id) === String(sceneId));
  if (!scene) throw new Error("The selected storyboard scene no longer exists.");
  const previous = (project.records?.storyboards || [])
    .filter(item => String(item.sceneId || "") === String(sceneId))
    .slice(-10)
    .map(item => "Frame " + (item.frame ?? "?") + ": " + String(item.prompt || "").slice(0, 190))
    .join("\n");
  return [
    "Generate exactly " + Math.max(1, Math.min(12, Number(shotCount) || 10)) + " NEW shots for this one scene only.",
    "Scene batch: " + batchNumber + ".",
    "Use the exact scene ID " + scene.id + " and exact scene name " + scene.name + ". Never invent or alter scene IDs.",
    "SCENE DETAILS: " + [scene.number ? "Scene number " + scene.number : "", scene.location ? "Location: " + scene.location : "", scene.time ? "Time: " + scene.time : "", scene.cast ? "Cast: " + scene.cast : "", scene.summary ? "Action: " + scene.summary : "", scene.props ? "Props: " + scene.props : ""].filter(Boolean).join(" | "),
    "Continue the scene's action causally. Vary camera size, angle, movement and visible action. Include useful establishing, medium, close-up, insert and reaction coverage without creating random filler.",
    "Preserve every character's locked face, age, body, wardrobe, props, screen direction, location and time-of-day. Do not introduce new characters, props or story events not supported by the screenplay or this scene.",
    "Each English generation_prompt must be at least 35 words, visually filmable, specific to this scene, with lens/composition, action, lighting and the established visual style. Do not place dialogue, typography, captions, logos or readable signs in the image.",
    "Avoid repeating or paraphrasing these already imported shots:",
    previous || "No storyboard shots have been imported for this scene yet.",
    "Return only the exact JSON structure required by the system instruction. Number frames from 1 within this batch."
  ].join("\n");
}

function coverageStatusText(language, project) {
  try {
    const plan = createStoryboardCoveragePlan(project, {
      targetDurationMinutes: Math.max(DEFAULT_FEATURE_DURATION_MINUTES, Number(project.targetDurationMinutes || DEFAULT_FEATURE_DURATION_MINUTES)),
      shotDurationSeconds: Number(project.targetShotDurationSeconds || DEFAULT_SHOT_DURATION_SECONDS)
    });
    if (language === "am") {
      return plan.availableStoryboardShots + "/" + plan.requiredShots + " unique storyboard shots ተገኝተዋል · scene coverage " + plan.missingShots + " ቀርተዋል · " + plan.scenes.length + " scenes";
    }
    return plan.availableStoryboardShots + "/" + plan.requiredShots + " unique storyboard shots imported · " + plan.missingShots + " scene-coverage shots remaining · " + plan.scenes.length + " scenes";
  } catch (error) {
    return error.message || String(error);
  }
}

export function renderMovieStudio(language = "am", project = {}) {
  const am = language === "am";
  const options = Object.entries(TASKS).map(([id, item]) =>
    '<option value="' + id + '">' + escapeHtml(item.label[language] || item.label.en) + '</option>'
  ).join("");
  const storyboardSceneOptions = (project.scenes ?? []).filter(scene => scene?.id).map(scene =>
    '<option value="' + escapeHtml(scene.id) + '">' +
    escapeHtml([scene.number, scene.name, scene.location].filter(Boolean).join(" · ")) +
    '</option>'
  ).join("");
  const draftList = (project.aiDrafts ?? []).slice().reverse().slice(0, 8).map(draft =>
    '<div class="list-row"><div><strong>' + escapeHtml(draft.title || draft.task || "AI draft") +
    '</strong><small>' + escapeHtml(new Date(draft.createdAt || Date.now()).toLocaleString()) +
    ' · ' + escapeHtml(draft.language || "am") + '</small></div><div class="list-actions">' +
    '<button class="button button-small button-ghost" data-movie-load="' + escapeHtml(draft.id) + '">' +
    (am ? "ክፈት" : "Load") + '</button><button class="button button-small button-danger" data-movie-delete="' +
    escapeHtml(draft.id) + '">×</button></div></div>'
  ).join("");
  return `
    <div class="page-head">
      <div><div class="eyebrow">ANTENEHE AI FILM FACTORY · AMHARIC FIRST</div>
      <h1>${am ? "AI Movie Creator" : "AI Movie Creator"}</h1>
      <p>${am ? "ከታሪክ ሀሳብ እስከ screenplay፣ characters፣ scenes፣ storyboard እና cinematic prompts ድረስ በአንድ የሥራ ቦታ ላይ ስራ።" : "Develop a film from concept to screenplay, characters, scenes, storyboards and cinematic prompts in one workspace."}</p></div>
      <div class="head-actions"><span class="tag info">AI WRITING ENGINE</span><span class="tag good">Amharic / English</span></div>
    </div>
    <div class="notice info"><strong>${am ? "የAI ጽሑፍ ሞዴል" : "AI writing engine"}:</strong>
      ${am ? "የAI ጽሑፍ ሞዴሉ በአማርኛና በእንግሊዝኛ የፊልም ልማት ይደግፋል። የርቀት አገልግሎቱ በብዛት ጊዜ ወረፋ ሊኖረው ወይም ለጊዜው ሊቋረጥ ይችላል። ካልተገናኘ Build Prompt ተጠቅመህ ሥራህን ቀጥል።" : "The writing engine supports Amharic and English film development. Remote service capacity can vary and requests may queue or temporarily fail. Use Build prompt only as a manual fallback."}
    </div>
    <section class="panel">
      <div class="panel-head"><h2>1. ${am ? "የፊልም ሀሳብና ተግባር" : "Film brief and task"}</h2>
      <span class="tag good">${escapeHtml(project.title || "New film")}</span></div>
      <div class="field-grid">
        <div class="field"><label for="movieTask">${am ? "የAI ተግባር" : "AI task"}</label><select id="movieTask">${options}</select></div>
        <div class="field"><label for="movieLanguage">${am ? "የውጤት ቋንቋ" : "Output language"}</label><select id="movieLanguage"><option value="am" ${am ? "selected" : ""}>አማርኛ · Amharic</option><option value="en" ${am ? "" : "selected"}>English</option></select></div>
      </div>
      <div class="field" id="movieStoryboardSceneWrap" hidden>
        <label for="movieStoryboardScene">${am ? "Storyboard የሚሠራበት ትዕይንት" : "Scene for this storyboard batch"}</label>
        <select id="movieStoryboardScene">
          <option value="">${am ? "ትዕይንት ምረጥ..." : "Choose a saved scene..."}</option>
          ${storyboardSceneOptions}
        </select>
        <small>${am ? "AI የሚመልሰው ሁሉም shot በዚህ ትዕይንት ብቻ እንዲሆን ይፈተሻል።" : "Every generated shot is validated against this exact scene ID."}</small>
      </div>
      <div class="field"><label for="movieDirection">${am ? "የታሪክ ሀሳብ / የተወሰነ ትዕይንት / ተጨማሪ መመሪያ" : "Story idea / selected scene / creative direction"}</label>
      <textarea id="movieDirection" rows="7" maxlength="14000" placeholder="${am ? "ምሳሌ፦ በአዲስ አበባ የሚኖር ወጣት በአንድ ቀን የሚያደርገው ውሳኔ ሕይወቱን ይቀይራል..." : "Example: A young person in Addis Ababa makes one decision that changes their life..." }"></textarea>
      <small>${am ? "የተመረጠው ተግባር፣ አስፈላጊው Project context እና የምታስገባው መመሪያ ለAI generation ወደ ውጭ ያለ አገልግሎት ይላካሉ። ሚስጥራዊ ወይም የደንበኛ ውሂብን ከመላክ በፊት ፈቃድና የPrivacy ሁኔታ አረጋግጥ።" : "The selected task, relevant project context and your brief are sent to an external AI service for generation. Review privacy requirements and remove confidential or client-owned content before submission."}</small>
      </div>
      <div class="form-actions">
        <button class="button" id="movieGenerate">✦ ${am ? "AI አሁን አስራ" : "Generate with AI"}</button>
        <button class="button button-ghost" id="movieBuildPrompt">${am ? "Prompt አዘጋጅ" : "Build prompt only"}</button>
      </div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>2. ${am ? "የAI ውጤት / Prompt" : "AI output / prompt"}</h2><span id="movieStatusBadge" class="tag warn">${am ? "ዝግጁ" : "Ready"}</span></div>
      <div id="movieStatus" class="notice info" role="status" aria-live="polite">${am ? "የፊልም ተግባር ምረጥ፣ ሀሳብ ጻፍና Generate ተጫን።" : "Choose a task, write a brief and tap Generate."}</div>
      <textarea id="movieOutput" class="movie-output" rows="18" spellcheck="true" placeholder="${am ? "የAI ውጤት እዚህ ይታያል..." : "AI output will appear here..."}"></textarea>
      <div class="form-actions">
        <button class="button" id="movieSaveDraft" disabled>${am ? "Draft አስቀምጥ" : "Save as draft"}</button>
        <button class="button button-ghost" id="movieAppendScript" disabled>${am ? "ወደ Screenplay ጨምር" : "Append to screenplay"}</button>
        <button class="button button-ghost" id="movieApplySynopsis" disabled>${am ? "Synopsis አዘምን" : "Set as synopsis"}</button>
        <button class="button button-ghost" id="movieUseMedia" disabled>${am ? "ወደ AI Media Lab ላክ" : "Use as image prompt"}</button>
        <button class="button button-ghost" id="movieImportStoryboard" disabled>${am ? "Storyboard ወደ Project ጨምር" : "Add storyboard to Project"}</button>
        <button class="button button-ghost" id="movieCopy" disabled>${am ? "Copy" : "Copy"}</button>
        <button class="button button-ghost" id="movieDownload" disabled>${am ? "TXT አውርድ" : "Download TXT"}</button>
      </div>
    </section>
    <section class="panel" id="movieCoverageBuilder">
      <div class="panel-head"><h2>3. ${am ? "የFeature Film Storyboard ሽፋን" : "Feature-film storyboard coverage"}</h2><span class="tag info">15-minute target</span></div>
      <p>${am ? "የፊልሙን ርዝመት በትዕይንቶች መካከል ያከፋፍላል፤ በእያንዳንዱ run የሚቀጥሉ ሁለት AI batches ያመነጫል እና ወዲያውኑ Project ውስጥ ያስቀምጣል።" : "Distributes the requested runtime across scenes, generates the next two AI storyboard batches, and saves each successful batch directly into the project."}</p>
      <div class="field-grid">
        <div class="field"><label for="movieCoverageMinutes">${am ? "የፊልም ርዝመት (ደቂቃ)" : "Target runtime (minutes)"}</label><input id="movieCoverageMinutes" type="number" min="1" max="180" step="1" value="${Math.max(DEFAULT_FEATURE_DURATION_MINUTES, Number(project.targetDurationMinutes || DEFAULT_FEATURE_DURATION_MINUTES))}"></div>
        <div class="field"><label for="movieCoverageShotSeconds">${am ? "የአንድ shot ርዝመት" : "Seconds per shot"}</label><select id="movieCoverageShotSeconds"><option value="2" ${Number(project.targetShotDurationSeconds || DEFAULT_SHOT_DURATION_SECONDS)===2?"selected":""}>2 sec</option><option value="5" ${Number(project.targetShotDurationSeconds || DEFAULT_SHOT_DURATION_SECONDS)===5?"selected":""}>5 sec</option><option value="10" ${Number(project.targetShotDurationSeconds || DEFAULT_SHOT_DURATION_SECONDS)===10?"selected":""}>10 sec</option></select></div>
        <div class="field"><label for="movieCoverageBatches">${am ? "በአንድ run የAI batches" : "AI batches per run"}</label><select id="movieCoverageBatches"><option value="1">1 batch</option><option value="2" selected>2 batches</option><option value="3">3 batches</option><option value="4">4 batches</option></select></div>
      </div>
      <div class="notice info" id="movieCoverageStatus" role="status" aria-live="polite">${coverageStatusText(language, project)}</div>
      <div class="form-actions"><button class="button" id="movieCoverageGenerate" type="button">${am ? "✦ ቀጣይ storyboard batches ፍጠር" : "✦ Generate next storyboard batches"}</button></div>
      <div class="progress-wrap" id="movieCoverageProgressWrap" hidden><div class="progress-bar"><div class="progress-fill" id="movieCoverageProgress" style="width:0%"></div></div></div>
      <p class="tiny">${am ? "ይህ የተለያዩ storyboard prompts ብቻ ነው፤ ቪዲዮ አያመነጭም። እያንዳንዱ batch አንድ AI text request እና የaccount quota ይጠቀማል። የተሳኩ batches ወዲያውኑ ይቀመጣሉ።" : "This creates storyboard prompts only, not video. Each batch uses one AI text request and its account quota. Every successful batch is saved immediately."}</p>
    </section>
    <div class="grid grid-2">
      <section class="panel"><div class="panel-head"><h2>3. ${am ? "የተቀመጡ AI Drafts" : "Saved AI drafts"}</h2><span class="tag info">${(project.aiDrafts ?? []).length}</span></div>
      <div id="movieDraftList" class="list">${draftList || '<div class="empty">' + (am ? "ገና Draft አልተቀመጠም።" : "No saved drafts yet.") + '</div>'}</div></section>
      <section class="panel"><div class="panel-head"><h2>4. ${am ? "የምስል፣ ድምፅና ቪዲዮ መሣሪያዎች" : "Image, voice and video tools"}</h2></div>
      <p>${am ? "የImage፣ Voice እና Sound መሳሪያዎች ከተዋቀሩ የርቀት AI አገልግሎቶች ጋር ይሰራሉ። አስፈላጊው ጽሑፍና ፋይል ብቻ ይላካል፤ ሚስጥራዊ የደንበኛ ውሂብን ያለ ፈቃድ አትላክ።" : "Image, voice and sound tools use configured remote AI services. Only the required prompts and media are sent; do not submit confidential client material without permission."}</p>
      <div class="list">
        <div class="list-row"><div><strong>AI Media Lab · FLUX / LTX-2.5</strong><small>${am ? "በዚህ App ውስጥ የሚገናኝ image generation እና image-to-video" : "Integrated image generation and image-to-video inside this app"}</small></div><button class="button button-small button-ghost" id="movieOpenMedia">${am ? "ክፈት" : "Open"}</button></div>
        <div class="list-row"><div><strong>Amharic Voice-over · OmniVoice specialist (in-app Audio Studio)</strong><small>${am ? "OmniVoice Amharic Specialist በAudio Studio ውስጥ ይሠራል፤ ድምፁን ፈትሽ" : "Integrated OmniVoice Amharic specialist; review pronunciation and quality"}</small></div><a class="button button-small button-ghost" href="https://huggingface.co/spaces/Professor/epfl-light-tts-comparison" target="_blank" rel="noopener noreferrer">${am ? "የሞዴል መረጃ ↗" : "Technical details ↗"}</a></div>
        <div class="list-row"><div><strong>Sound Effects · MOSS v2 (in-app Audio Studio)</strong><small>${am ? "MOSS SoundEffect በAudio Studio ውስጥ እስከ 30 ሰከንድ ያመነጫል" : "Integrated MOSS v2 ambient and Foley sound generation; up to 30 seconds"}</small></div><a class="button button-small button-ghost" href="https://huggingface.co/spaces/OpenMOSS-Team/MOSS-SoundEffect-v2.0" target="_blank" rel="noopener noreferrer">${am ? "ክፈት ↗" : "Open ↗"}</a></div>
      </div>
      <div class="notice warn">${am ? "የተሟላ final film በአንድ Generate አይወጣም። Scene-by-scene assets አዘጋጅ፣ ከዚያ Post-production ውስጥ በvideo editor አዋህድ።" : "A finished movie is not produced by one Generate click. Create scene-by-scene assets, then assemble them in a video editor during post-production."}</div>
      </section>
    </div>
    ${renderAudioStudio(language, project)}
  `;
}

export function bindMovieStudio(root, { language = "am", project, onChange = () => {}, onNavigate = () => {}, toast = () => {} } = {}) {
  const $ = selector => root.querySelector(selector);
  const task = $("#movieTask");
  const lang = $("#movieLanguage");
  const direction = $("#movieDirection");
  const output = $("#movieOutput");
  const generate = $("#movieGenerate");
  const status = $("#movieStatus");
  const badge = $("#movieStatusBadge");
  let currentTask = "concept";
  let currentLanguage = language;
  const setStatus = (message, kind = "info") => {
    status.textContent = message;
    status.className = "notice " + (kind === "good" ? "cloud-good" : kind === "danger" ? "danger" : "info");
    badge.textContent = kind === "good" ? (language === "am" ? "ተጠናቋል" : "Complete") : kind === "danger" ? (language === "am" ? "ስህተት" : "Error") : (language === "am" ? "በሂደት ላይ" : "Working");
    badge.className = "tag " + (kind === "good" ? "good" : kind === "danger" ? "off" : "warn");
  };
  const outputReady = (enabled, generated = enabled, mediaReady = false, storyboardReady = false) => {
    $("#movieSaveDraft").disabled = !generated;
    $("#movieAppendScript").disabled = !generated || currentTask === "storyboardBatch";
    $("#movieApplySynopsis").disabled = !generated || currentTask === "storyboardBatch";
    $("#movieUseMedia").disabled = !mediaReady;
    $("#movieImportStoryboard").disabled = !storyboardReady;
    for (const id of ["#movieCopy", "#movieDownload"]) $(id).disabled = !enabled;
  };
  const storyboardSceneSelect = $("#movieStoryboardScene");
  const storyboardSceneWrap = $("#movieStoryboardSceneWrap");
  const syncStoryboardSceneControl = () => {
    const visible = task.value === "storyboardBatch";
    storyboardSceneWrap.hidden = !visible;
    storyboardSceneSelect.required = visible;
  };
  const storyboardBatchRows = () => {
    if (currentTask !== "storyboardBatch") return [];
    const targetSceneId = storyboardSceneSelect.value;
    if (!targetSceneId) throw new Error(language === "am" ? "ለStoryboard batch ትዕይንት ምረጥ።" : "Choose a scene for this storyboard batch.");
    return parseStoryboardBatch(output.value, project, { targetSceneId, minShots: 1, maxShots: 12, expectedShots: 10 });
  };
  task.addEventListener("change", () => {
    currentTask = task.value;
    currentLanguage = lang.value;
    syncStoryboardSceneControl();
    outputReady(Boolean(output.value.trim()), false, false, false);
  });
  storyboardSceneSelect.addEventListener("change", () => {
    outputReady(Boolean(output.value.trim()), false, false, false);
  });
  syncStoryboardSceneControl();
  const updateHistory = () => {
    const host = $("#movieDraftList");
    const am = language === "am";
    const drafts = (project.aiDrafts ?? []).slice().reverse().slice(0, 8);
    host.innerHTML = drafts.length ? drafts.map(d =>
      '<div class="list-row"><div><strong>' + escapeHtml(d.title || d.task || "AI draft") + '</strong><small>' +
      escapeHtml(new Date(d.createdAt || Date.now()).toLocaleString()) + ' · ' + escapeHtml(d.language || "am") +
      '</small></div><div class="list-actions"><button class="button button-small button-ghost" data-movie-load="' +
      escapeHtml(d.id) + '">' + (am ? "ክፈት" : "Load") + '</button><button class="button button-small button-danger" data-movie-delete="' +
      escapeHtml(d.id) + '">×</button></div></div>'
    ).join("") : '<div class="empty">' + (am ? "ገና Draft አልተቀመጠም።" : "No saved drafts yet.") + '</div>';
    host.querySelectorAll("[data-movie-load]").forEach(button => button.addEventListener("click", () => {
      const draft = project.aiDrafts.find(item => item.id === button.dataset.movieLoad);
      if (!draft) return;
      output.value = draft.content || "";
      currentTask = draft.task || "concept";
      task.value = currentTask;
      currentLanguage = draft.language || "am";
      lang.value = currentLanguage;
      syncStoryboardSceneControl();
      if (currentTask === "storyboardBatch") {
        try {
          const savedBatch = JSON.parse(String(draft.content || ""));
          const savedSceneId = savedBatch.shots?.[0]?.scene_id;
          if (project.scenes?.some(scene => String(scene.id) === String(savedSceneId))) {
            storyboardSceneSelect.value = String(savedSceneId);
          }
        } catch { /* malformed drafts stay visible but cannot be imported */ }
      }
      let canImportStoryboard = false;
      try { canImportStoryboard = storyboardBatchRows().length > 0; } catch { /* keep import disabled for invalid drafts */ }
      outputReady(Boolean(output.value.trim()), true, currentTask === "visual", canImportStoryboard);
      setStatus(am ? "Draft ተከፍቷል።" : "Draft loaded.", "good");
    }));
    host.querySelectorAll("[data-movie-delete]").forEach(button => button.addEventListener("click", () => {
      const id = button.dataset.movieDelete;
      if (!globalThis.confirm?.(am ? "ይህን Draft ማጥፋት?" : "Delete this draft?")) return;
      project.aiDrafts = (project.aiDrafts ?? []).filter(item => item.id !== id);
      onChange();
      updateHistory();
    }));
  };
  const currentPrompt = () => {
    currentTask = task.value;
    currentLanguage = lang.value;
    syncStoryboardSceneControl();
    let creativeDirection = direction.value;
    if (currentTask === "storyboardBatch") {
      const targetSceneId = storyboardSceneSelect.value;
      if (!targetSceneId) throw new Error(language === "am" ? "ለStoryboard batch ትዕይንት ምረጥ።" : "Choose a scene for this storyboard batch.");
      creativeDirection = [
        buildStoryboardCoverageDirection(project, targetSceneId, 1, 10),
        creativeDirection.trim() ? "ADDITIONAL CREATIVE DIRECTION: " + creativeDirection.trim() : ""
      ].filter(Boolean).join("\n\n");
    }
    const error = validateMovieRequest({ task: currentTask, language: currentLanguage, direction: creativeDirection });
    if (error) throw new Error(error);
    return buildMovieMessages(project, { task: currentTask, language: currentLanguage, direction: creativeDirection });
  };
  const buildFallbackPrompt = () => {
    const messages = currentPrompt();
    output.value = "SYSTEM INSTRUCTION\n" + messages.system + "\n\nUSER REQUEST\n" + messages.user;
    outputReady(true, false);
    setStatus(language === "am" ? "Prompt ተዘጋጅቷል። ይህ ጽሑፍ AI አልተፈጠረም፤ Copy/Download ብቻ ይጠቀሙ።" : "Prompt ready. This is not AI-generated text; only copy or download it.", "good");
  };
  $("#movieBuildPrompt").addEventListener("click", () => {
    try { buildFallbackPrompt(); } catch (error) { setStatus(error.message, "danger"); }
  });
  generate.addEventListener("click", async () => {
    let messages;
    try { messages = currentPrompt(); }
    catch (error) { setStatus(error.message, "danger"); direction.focus(); return; }
    generate.disabled = true;
    $("#movieBuildPrompt").disabled = true;
    outputReady(false);
    output.value = "";
    setStatus(language === "am" ? "የAI ጽሑፍ አገልግሎት ጋር በመገናኘት ላይ..." : "Connecting to the AI writing service...");
    try {
      const accessToken = await getStudioAccessToken();
      const headers = {
        "Content-Type": "application/json",
        "apikey": STUDIO_SUPABASE_PUBLISHABLE_KEY,
      };
      if (accessToken) headers.Authorization = "Bearer " + accessToken;
      const response = await fetch(STUDIO_GENERATE_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({ task: currentTask, language: currentLanguage, system: messages.system, prompt: messages.user, hfToken: getHuggingFaceToken() })
      });
      const data = await response.json().catch(() => ({}));
      if (data.truncated === true && typeof data.partialContent === "string") {
        output.value = data.partialContent;
        outputReady(Boolean(output.value.trim()), false, false);
        setStatus(data.error || (language === "am" ? "የAI ምላሹ አልተጠናቀቀም። Quota ተመልሷል።" : "The AI response was incomplete. Your quota was restored."), "danger");
        toast(language === "am" ? "ያልተጠናቀቀ ውጤት አልተቀመጠም፤ quota ተመልሷል።" : "Incomplete output was not accepted; quota restored.");
        return;
      }
      if (!response.ok || !data.ok) throw new Error(data.error || ("AI request failed (" + response.status + ")."));
      if (typeof data.content !== "string" || !data.content.trim()) throw new Error("The AI Space returned an empty result.");
      output.value = data.content.trim();
      let storyboardRows = [];
      let storyboardError = "";
      if (currentTask === "storyboardBatch") {
        try { storyboardRows = storyboardBatchRows(); }
        catch (validationError) { storyboardError = validationError.message; }
      }
      outputReady(true, true, currentTask === "visual", storyboardRows.length > 0);
      if (storyboardError) {
        setStatus((language === "am" ? "AI ጽሑፍ መጥቷል፤ ግን Storyboard JSON ለImport አልተረጋገጠም፦ " : "AI text arrived, but the storyboard JSON did not pass import validation: ") + storyboardError, "danger");
      } else {
        setStatus((language === "am" ? "AI ጽሑፍ ተፈጥሯል · " : "AI text generated · ") + (data.model || "Gemma 4 E4B"), "good");
      }
      toast(language === "am" ? "የAI ምላሽ መጥቷል።" : "AI response received.");
    } catch (error) {
      const reason = error instanceof TypeError ? (language === "am" ? "የSupabase AI የጽሑፍ አገልግሎት ወይም Internet ግንኙነት አልተገናኘም።" : "The Supabase AI writing service or network connection is unavailable.") : error.message;
      setStatus(reason + (language === "am" ? " የPrompt fallback በመጠቀም ለመቀጠል 'Prompt አዘጋጅ' ተጠቀም።" : " Use Build prompt only to continue with another model."), "danger");
    } finally {
      generate.disabled = false;
      $("#movieBuildPrompt").disabled = false;
    }
  });
  $("#movieSaveDraft").addEventListener("click", () => {
    const content = output.value.trim();
    if (!content) return;
    project.aiDrafts ??= [];
    const id = "draft_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
    project.aiDrafts.push({ id, task: currentTask, title: getMovieTask(currentTask)?.label[currentLanguage] || currentTask, language: currentLanguage, content, createdAt: new Date().toISOString() });
    onChange();
    updateHistory();
    toast(language === "am" ? "Draft በProject ውስጥ ተቀምጧል።" : "Draft saved in the project.");
  });
  $("#movieAppendScript").addEventListener("click", () => {
    const content = output.value.trim();
    if (!content) return;
    const separator = project.screenplay?.trim() ? "\n\n" : "";
    project.screenplay = (project.screenplay || "") + separator + content;
    onChange();
    toast(language === "am" ? "ወደ Screenplay ተጨምሯል።" : "Appended to screenplay.");
  });
  $("#movieApplySynopsis").addEventListener("click", () => {
    const content = output.value.trim();
    if (!content) return;
    if (!globalThis.confirm?.(language === "am" ? "የአሁኑን Synopsis በዚህ ውጤት መተካት?" : "Replace the current synopsis with this AI output?")) return;
    project.synopsis = content;
    onChange();
    toast(language === "am" ? "Synopsis ተዘምኗል።" : "Synopsis updated.");
  });
  $("#movieCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      toast(language === "am" ? "ተቅድቷል።" : "Copied.");
    } catch { setStatus(language === "am" ? "Clipboard አልተሳካም። ጽሑፉን በእጅ ቅዳ።" : "Clipboard failed. Select and copy the text manually.", "danger"); }
  });
  $("#movieDownload").addEventListener("click", () => {
    const blob = new Blob([output.value], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = (project.title || "antenehe-film").replace(/[^\p{L}\p{N}-]+/gu, "-") + "-" + currentTask + ".txt";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("#movieImportStoryboard").addEventListener("click", () => {
    let rows;
    try { rows = storyboardBatchRows(); }
    catch (error) { setStatus(error.message, "danger"); return; }

    project.records ??= {};
    project.records.storyboards ??= [];
    const { records: additions, skippedDuplicates } = buildStoryboardImportRecords(project.records.storyboards, rows);

    if (!additions.length) {
      setStatus(language === "am" ? "በዚህ batch ውስጥ " + skippedDuplicates + " prompt ቀድሞ ነበር፤ አዲስ አልተጨመረም።" : skippedDuplicates + " prompts already existed in this batch; no duplicate was added.", "info");
      return;
    }
    project.records.storyboards.push(...additions);
    onChange();
    outputReady(true, true, false, false);
    setStatus((language === "am" ? additions.length + " አዲስ storyboard shots ወደ Project ተጨምረዋል።" : additions.length + " new storyboard shots were added to the project."), "good");
    toast(language === "am" ? "Storyboard batch ተቀምጧል።" : "Storyboard batch saved.");
  });
  $("#movieUseMedia").addEventListener("click", () => {
    const content = output.value.trim();
    if (!content || currentTask !== "visual") return;
    project.pendingMediaPrompt = content.slice(0, 3000);
    onChange();
    toast(language === "am" ? "የVisual prompt ወደ AI Media Lab ተላክ።" : "Visual prompt sent to AI Media Lab.");
    onNavigate("media");
  });
  const coverageButton = $("#movieCoverageGenerate");
  const coverageStatus = $("#movieCoverageStatus");
  const coverageProgressWrap = $("#movieCoverageProgressWrap");
  const coverageProgress = $("#movieCoverageProgress");
  coverageButton.addEventListener("click", async () => {
    const targetMinutes = Number($("#movieCoverageMinutes").value);
    const shotSeconds = Number($("#movieCoverageShotSeconds").value);
    const maxBatches = Math.max(1, Math.min(4, Number($("#movieCoverageBatches").value) || 2));
    let plan;
    try {
      plan = createStoryboardCoveragePlan(project, { targetDurationMinutes: targetMinutes, shotDurationSeconds: shotSeconds });
    } catch (error) {
      coverageStatus.textContent = error.message || String(error);
      coverageStatus.className = "notice danger";
      return;
    }
    if (!project.scenes?.length) {
      coverageStatus.textContent = language === "am" ? "በመጀመሪያ Scene Breakdown ውስጥ ትዕይንቶችን ጨምር።" : "Add scenes in Scene Breakdown before generating storyboard coverage.";
      coverageStatus.className = "notice danger";
      return;
    }
    if (plan.readyForFullDuration) {
      coverageStatus.textContent = language === "am" ? "ለተመረጠው ርዝመት በቂ የተለያዩ shots አሉ።" : "The project already has enough unique shots for this runtime.";
      coverageStatus.className = "notice cloud-good";
      return;
    }

    project.targetDurationMinutes = targetMinutes;
    project.targetShotDurationSeconds = shotSeconds;
    coverageButton.disabled = true;
    generate.disabled = true;
    $("#movieBuildPrompt").disabled = true;
    coverageProgressWrap.hidden = false;
    coverageProgress.style.width = "0%";
    let addedTotal = 0;
    let completedBatches = 0;
    let failure = "";
    try {
      for (let batchIndex = 0; batchIndex < maxBatches; batchIndex++) {
        plan = createStoryboardCoveragePlan(project, { targetDurationMinutes: targetMinutes, shotDurationSeconds: shotSeconds });
        if (plan.readyForFullDuration) break;
        const nextScene = plan.scenes
          .filter(scene => scene.missingShots > 0)
          .sort((a, b) => b.missingShots - a.missingShots)[0];
        if (!nextScene) break;
        const batchSize = Math.max(1, Math.min(12, Math.min(10, nextScene.missingShots || 10)));
        const directionText = buildStoryboardCoverageDirection(project, nextScene.sceneId, completedBatches + 1, batchSize);
        const messages = buildMovieMessages(project, { task: "storyboardBatch", language: "am", direction: directionText });
        currentTask = "storyboardBatch";
        currentLanguage = "am";
        task.value = currentTask;
        lang.value = currentLanguage;
        storyboardSceneSelect.value = nextScene.sceneId;
        syncStoryboardSceneControl();
        direction.value = directionText;
        setStatus(language === "am" ? "የStoryboard batch በAI እየተዘጋጀ ነው፦ " + nextScene.scene + " · " + (batchIndex + 1) + "/" + maxBatches : "Generating storyboard batch: " + nextScene.scene + " · " + (batchIndex + 1) + "/" + maxBatches);
        coverageStatus.textContent = (language === "am" ? "Batch " : "Batch ") + (batchIndex + 1) + "/" + maxBatches + " · " + nextScene.scene + " · " + nextScene.missingShots + (language === "am" ? " shots ይቀራሉ" : " shots remaining");
        const accessToken = await getStudioAccessToken();
        const headers = {
          "Content-Type": "application/json",
          "apikey": STUDIO_SUPABASE_PUBLISHABLE_KEY,
        };
        if (accessToken) headers.Authorization = "Bearer " + accessToken;
        const response = await fetch(STUDIO_GENERATE_URL, {
          method: "POST",
          headers,
          body: JSON.stringify({ task: "storyboardBatch", language: "am", system: messages.system, prompt: messages.user, hfToken: getHuggingFaceToken() })
        });
        const data = await response.json().catch(() => ({}));
        if (data.truncated === true) throw new Error(data.error || "The storyboard batch was incomplete. No partial shots were imported.");
        if (!response.ok || !data.ok) throw new Error(data.error || ("AI request failed (" + response.status + ")."));
        if (typeof data.content !== "string" || !data.content.trim()) throw new Error("The AI service returned an empty storyboard batch.");
        const rows = parseStoryboardBatch(data.content, project, { targetSceneId: nextScene.sceneId, minShots: batchSize, maxShots: batchSize, expectedShots: batchSize });
        const imported = buildStoryboardImportRecords(project.records?.storyboards || [], rows);
        if (!imported.records.length) {
          throw new Error(language === "am" ? "AI batch አዲስ unique prompts አላመጣም። ድግግሞሹ ተከልክሏል።" : "The AI batch added no new unique prompts; duplicates were rejected.");
        }
        project.records ??= {};
        project.records.storyboards ??= [];
        project.records.storyboards.push(...imported.records);
        addedTotal += imported.records.length;
        completedBatches += 1;
        onChange();
        const after = createStoryboardCoveragePlan(project, { targetDurationMinutes: targetMinutes, shotDurationSeconds: shotSeconds });
        coverageProgress.style.width = Math.round((completedBatches / maxBatches) * 100) + "%";
        coverageStatus.textContent = (language === "am" ? "ተቀምጧል፦ " : "Saved: ") + imported.records.length + (language === "am" ? " አዲስ shots · ጠቅላላ " : " new shots · total ") + after.availableStoryboardShots + "/" + after.requiredShots + (language === "am" ? " · ቀሪ " : " · remaining ") + after.missingShots;
        output.value = JSON.stringify({ shots: rows.map(row => ({
          scene_id: row.sceneId, scene_name: row.scene, frame: row.frame,
          visual_am: row.visual, generation_prompt: row.prompt, camera: row.camera,
          lighting: row.lighting, continuity: row.continuity
        })) }, null, 2);
        outputReady(true, true, false, false);
      }
      plan = createStoryboardCoveragePlan(project, { targetDurationMinutes: targetMinutes, shotDurationSeconds: shotSeconds });
      const complete = plan.readyForFullDuration;
      const message = complete
        ? (language === "am" ? "የStoryboard coverage ተሟልቷል። " : "Storyboard coverage is complete. ") + plan.availableStoryboardShots + "/" + plan.requiredShots
        : (language === "am" ? "በዚህ run " : "This run saved ") + addedTotal + (language === "am" ? " አዲስ shots አስቀምጧል። ቀሪ " : " new shots. Remaining ") + plan.missingShots + (language === "am" ? " አሉ፤ ቀጣይ batch ከዚህ ቦታ ይቀጥላል።" : "; run the next batch to continue.");
      coverageStatus.textContent = message;
      coverageStatus.className = complete ? "notice cloud-good" : "notice info";
      setStatus(message, complete ? "good" : "info");
      if (!addedTotal && !complete) toast(language === "am" ? "አዲስ storyboard shot አልተጨመረም።" : "No new storyboard shots were added.");
    } catch (error) {
      failure = error.message || String(error);
      coverageStatus.textContent = (language === "am" ? "የStoryboard generation ተቋርጧል፦ " : "Storyboard generation stopped: ") + failure + (addedTotal ? (language === "am" ? " · ቀድሞ የተሳኩ batches ተቀምጠዋል።" : " · Earlier successful batches remain saved.") : "");
      coverageStatus.className = "notice danger";
      setStatus(failure, "danger");
    } finally {
      coverageButton.disabled = false;
      generate.disabled = false;
      $("#movieBuildPrompt").disabled = false;
      coverageProgressWrap.hidden = completedBatches === 0;
      coverageProgress.style.width = completedBatches ? "100%" : "0%";
    }
  });

  $("#movieOpenMedia").addEventListener("click", () => onNavigate("media"));
  bindAudioStudio(root, { language, project, toast });
  updateHistory();
}
