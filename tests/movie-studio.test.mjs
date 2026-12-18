import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
const movieSource = readFileSync(new URL("../movie-studio.js", import.meta.url), "utf8");
import { buildMovieMessages, buildStoryboardImportRecords, buildStoryboardCoverageDirection, createStoryboardCoveragePlan, getMovieTask, parseStoryboardBatch, renderMovieStudio, validateMovieRequest } from "../movie-studio.js";

const project = {
  title: "ቀሪው",
  genre: "ድራማ",
  format: "Short film",
  language: "am",
  logline: "አንድ ውሳኔ ሕይወትን ይቀይራል።",
  synopsis: "በአንድ ቀን የሚፈጠር ድራማ።",
  screenplay: "INT. ቤት - NIGHT",
  acts: [{ name: "Act I", summary: "ምርጫ" }],
  scenes: [{ number: 1, name: "INT. ቤት", location: "Addis Ababa", time: "Night" }],
  records: { characters: [{ name: "ANTENEH", appearance: "fictional Ethiopian man", wardrobe: "black hoodie", arc: "learns courage" }], shots: [] },
  aiDrafts: []
};

test("movie task catalog includes the key film-production stages", () => {
  for (const id of ["concept", "outline", "screenplay", "scene", "characters", "storyboard", "storyboardBatch", "shotlist", "visual", "dialogue"]) {
    assert.ok(getMovieTask(id), "missing task: " + id);
  }
  assert.equal(getMovieTask("unknown"), null);
});

test("movie request validation rejects invalid task, language and empty direction", () => {
  assert.match(validateMovieRequest({ task: "bad", language: "am", direction: "hello" }), /valid movie-production task/i);
  assert.match(validateMovieRequest({ task: "concept", language: "fr", direction: "hello" }), /language/i);
  assert.match(validateMovieRequest({ task: "concept", language: "am", direction: "  " }), /Enter a story idea/i);
  assert.equal(validateMovieRequest({ task: "concept", language: "am", direction: "ህልውና" }), "");
});

test("Amharic system instruction requires Ethiopic writing and character continuity", () => {
  const result = buildMovieMessages(project, { task: "screenplay", language: "am", direction: "አንድ ሰው ወደ ቤት ይገባል" });
  assert.match(result.system, /በኢትዮጵያ ፊደል/);
  assert.match(result.system, /የተቆለፉ/);
  assert.match(result.user, /ቀሪው/);
  assert.match(result.user, /ANTENEH/);
  assert.match(result.user, /black hoodie/);
  assert.match(result.user, /አንድ ሰው/);
});

test("visual task asks for an English prompt with no text or watermark", () => {
  const result = buildMovieMessages(project, { task: "visual", language: "am", direction: "የገጸ ባህሪ ፖርትሬት" });
  assert.match(result.user, /image-generation prompt in English/i);
  assert.match(getMovieTask("visual").instruction, /no text, no logos, no watermark/i);
});

test("Movie Studio screen is Amharic-first and exposes save/apply/download actions", () => {
  const page = renderMovieStudio("am", project);
  assert.match(page, /AI Movie Creator/);
  assert.match(page, /movieGenerate/);
  assert.match(page, /movieSaveDraft/);
  assert.match(page, /movieAppendScript/);
  assert.match(page, /movieApplySynopsis/);
  assert.match(page, /movieUseMedia/);
  assert.match(page, /movieImportStoryboard/);
  assert.match(page, /movieStoryboardSceneWrap/);
  assert.match(page, /movieStoryboardScene/);
  assert.match(page, /AI WRITING ENGINE/);
  assert.match(page, /የሥራ ፍሰት/);
  assert.match(page, /movieOpenAudio/);
  assert.match(page, /id="movieOutput" class="movie-output" rows="8"/);
  assert.match(page, /id="movieAdvancedTools"/);
  assert.doesNotMatch(page, /id="movieAdvancedTools" open/);
  assert.match(movieSource, /onNavigate\("sound"\)/);
  assert.doesNotMatch(page, /renderAudioStudio/);
});

test("movie page escapes project title in HTML", () => {
  const page = renderMovieStudio("en", { ...project, title: '<img src=x onerror=alert(1)>' });
  assert.doesNotMatch(page, /<img src=x onerror=alert\(1\)>/);
});




const storyboardProject = {
  scenes: [{ id: "scene_01", number: 1, name: "EXT. Addis Ababa street", location: "Addis Ababa", time: "Night" }],
  records: { storyboards: [] }
};

function storyboardBatch(overrides = {}) {
  return {
    shots: [{
      scene_id: "scene_01",
      scene_name: "EXT. Addis Ababa street",
      frame: 1,
      visual_am: "ያሬድ በዝናብ ውስጥ ቁልፉን ያነሳል።",
      generation_prompt: "Cinematic close-up of a fictional Ethiopian man lifting a small brass key from wet pavement after rain, natural skin texture, shallow depth of field, realistic 35mm film still, no text, no logos, no watermark, with balanced cinematic composition.",
      camera: "85mm close-up, slow push-in",
      lighting: "Soft blue-hour ambient with warm street practicals",
      continuity: "Same brass key, charcoal rain jacket and wet pavement",
      ...overrides
    }]
  };
}

test("AI storyboard batch task requests strict JSON and exposes a safe import action", () => {
  const projectWithScene = { ...project, scenes: [{ id: "scene_01", number: 1, name: "Scene 1" }] };
  const result = buildMovieMessages(projectWithScene, {
    task: "storyboardBatch",
    language: "am",
    direction: "Generate 8 to 12 shots for scene 1."
  });
  assert.match(result.user, /ID: scene_01/);
  assert.match(getMovieTask("storyboardBatch").instruction, /valid JSON/i);
  assert.match(getMovieTask("storyboardBatch").instruction, /exact existing scene ID/i);
  assert.match(getMovieTask("storyboardBatch").instruction, /1–12/);
  assert.match(getMovieTask("storyboardBatch").instruction, /final coverage batch may contain fewer/i);
});

test("storyboard batch parser accepts fenced JSON and maps only existing scenes", () => {
  const fence = String.fromCharCode(96).repeat(3);
  const input = "Here is the batch:\n" + fence + "json\n" + JSON.stringify(storyboardBatch()) + "\n" + fence;
  const rows = parseStoryboardBatch(input, storyboardProject);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sceneId, "scene_01");
  assert.equal(rows[0].scene, "EXT. Addis Ababa street");
  assert.equal(rows[0].frame, 1);
  assert.match(rows[0].visual, /ያሬድ/);
  assert.match(rows[0].prompt, /Cinematic close-up/);
  assert.equal(rows[0].camera, "85mm close-up, slow push-in");
});

test("storyboard batch parser rejects invented scene IDs", () => {
  const payload = storyboardBatch({ scene_id: "scene_not_in_project" });
  assert.throws(() => parseStoryboardBatch(JSON.stringify(payload), storyboardProject), /unknown scene ID/i);
});

test("storyboard batch parser rejects incomplete or non-English generation prompts", () => {
  const missing = storyboardBatch({ generation_prompt: "too short" });
  assert.throws(() => parseStoryboardBatch(JSON.stringify(missing), storyboardProject), /detailed English prompt/i);

  const thirtyFourWords = ["Cinematic", ...Array(33).fill("visual")].join(" ");
  assert.equal(thirtyFourWords.split(" ").length, 34);
  assert.throws(
    () => parseStoryboardBatch(JSON.stringify(storyboardBatch({ generation_prompt: thirtyFourWords })), storyboardProject),
    /at least 35 English words/i
  );
  const amharic = storyboardBatch({ generation_prompt: "ይህ በአማርኛ ብቻ የተጻፈ የምስል መግለጫ ነው፤ ገጸ ባህሪው በጎዳና ላይ በዝናብ መካከል ቁልፍ እያነሳ ይታያል። ብርሃኑ ሞቅ ያለ ነው። በጀርባ የከተማው መብራቶች ይታያሉ። ካሜራው በቀስታ ይንቀሳቀሳል። የውሃ ጠብታዎች በመንገዱ ላይ ያንጸባርቃሉ። ገጸ ባህሪው ጥቁር ሹራብ ለብሷል። ድምፁ ዝም ነው። የጀርባው ብርሃን እና ጥላ በጥሩ ሁኔታ ይደራጃሉ።" });
  assert.throws(() => parseStoryboardBatch(JSON.stringify(amharic), storyboardProject), /must be English/i);
  const exactlyThirtyFiveWords = [ "Cinematic", ...Array(34).fill("visual") ].join(" ");
  assert.equal(parseStoryboardBatch(
    JSON.stringify(storyboardBatch({ generation_prompt: exactlyThirtyFiveWords })),
    storyboardProject
  ).length, 1);
});

test("storyboard batch parser rejects duplicated prompts and oversized batches", () => {
  const duplicated = storyboardBatch();
  duplicated.shots.push({ ...duplicated.shots[0], frame: 2 });
  assert.throws(() => parseStoryboardBatch(JSON.stringify(duplicated), storyboardProject), /duplicate generation prompts/i);
  const tooMany = storyboardBatch();
  tooMany.shots = Array.from({ length: 13 }, (_, i) => ({
    ...tooMany.shots[0],
    frame: i + 1,
    generation_prompt: tooMany.shots[0].generation_prompt + " Distinct shot variation " + i
  }));
  assert.throws(() => parseStoryboardBatch(JSON.stringify(tooMany), storyboardProject), /between 1 and 12 shots/i);
});

test("storyboard batch parser rejects malformed JSON and invalid frame numbers", () => {
  assert.throws(() => parseStoryboardBatch("{bad json}", storyboardProject), /JSON is invalid/i);
  const invalidFrame = storyboardBatch({ frame: 0 });
  assert.throws(() => parseStoryboardBatch(JSON.stringify(invalidFrame), storyboardProject), /invalid frame number/i);
  const repeatedFrames = storyboardBatch();
  repeatedFrames.shots.push({
    ...repeatedFrames.shots[0],
    generation_prompt: "A completely different camera composition and dramatic reaction shot inside the same street scene, using a 50mm lens and warm practical lighting with unique action and framing, while preserving the same character identity and wardrobe across every cut with believable film continuity and natural proportions."
  });
  assert.throws(() => parseStoryboardBatch(JSON.stringify(repeatedFrames), storyboardProject), /repeats frame 1/i);
});

test("storyboard batch import is append-only, deduplicates prompts and offsets scene frame numbers", () => {
  const existing = [
    { id: "old_1", sceneId: "scene_01", frame: 5, prompt: "An existing unique visual prompt for this scene." }
  ];
  const original = structuredClone(existing);
  let sequence = 0;
  const result = buildStoryboardImportRecords(existing, [
    { sceneId: "scene_01", scene: "Street", frame: 1, prompt: "A new first shot with an establishing cinematic composition." },
    { sceneId: "scene_01", scene: "Street", frame: 2, prompt: "A new second shot showing a different close-up reaction." },
    { sceneId: "scene_01", scene: "Street", frame: 3, prompt: "An existing unique visual prompt for this scene." }
  ], () => "new_" + (++sequence));

  assert.deepEqual(existing, original);
  assert.equal(result.records.length, 2);
  assert.equal(result.skippedDuplicates, 1);
  assert.deepEqual(result.records.map(row => row.id), ["new_1", "new_2"]);
  assert.deepEqual(result.records.map(row => row.frame), [6, 7]);
  assert.ok(result.records.every(row => row.source === "ai-storyboard-batch"));
});

test("feature-film storyboard coverage distributes 180 unique shots across existing scenes", () => {
  const scenes = Array.from({ length: 5 }, (_, i) => ({
    id: "scene_" + (i + 1), number: i + 1, name: "Scene " + (i + 1),
    location: "Addis Ababa", time: "Day", summary: "Scene action " + (i + 1)
  }));
  const projectWithCoverage = {
    ...project,
    scenes,
    records: {
      ...project.records,
      storyboards: Array.from({ length: 8 }, (_, i) => ({
        id: "board_" + i,
        sceneId: scenes[i % scenes.length].id,
        frame: Math.floor(i / scenes.length) + 1,
        prompt: "A unique cinematic film shot showing an Ethiopian character performing a specific action in a detailed location, with layered foreground and background composition, natural human movement, consistent wardrobe and props, a deliberate 35mm lens, motivated lighting, realistic skin texture, restrained color grading, and no text or logos. Variation " + i
      }))
    }
  };
  const plan = createStoryboardCoveragePlan(projectWithCoverage, {
    targetDurationMinutes: 15,
    shotDurationSeconds: 5
  });
  assert.equal(plan.requiredShots, 180);
  assert.equal(plan.availableStoryboardShots, 8);
  assert.equal(plan.missingShots, 172);
  assert.equal(plan.scenes.reduce((sum, scene) => sum + scene.targetShots, 0), 180);
  assert.equal(plan.scenes.reduce((sum, scene) => sum + scene.missingShots, 0), 172);
  assert.ok(plan.scenes.every(scene => scene.targetShots === 36));
});

test("coverage direction locks one existing scene and lists previous shots to avoid", () => {
  const p = {
    scenes: [{ id: "scene_01", name: "EXT. Addis Ababa street" }],
    records: { storyboards: [{
      sceneId: "scene_01", frame: 1,
      prompt: "A unique establishing shot of a fictional Ethiopian street after rain at blue hour."
    }] }
  };
  const prompt = buildStoryboardCoverageDirection(p, "scene_01", 2, 10);
  assert.match(prompt, /exactly 10 NEW shots/i);
  assert.match(prompt, /scene_01/);
  assert.match(prompt, /A unique establishing shot/);
  assert.match(prompt, /avoid/i);
  assert.throws(() => buildStoryboardCoverageDirection(p, "missing_scene", 1, 10), /no longer exists/i);
});

test("Movie Studio exposes resumable automatic feature-film storyboard coverage", () => {
  const page = renderMovieStudio("am", project);
  assert.match(page, /movieCoverageBuilder/);
  assert.match(page, /movieCoverageMinutes/);
  assert.match(page, /movieCoverageShotSeconds/);
  assert.match(page, /movieCoverageBatches/);
  assert.match(page, /movieCoverageGenerate/);
  assert.match(page, /movieCoverageStatus/);
});


test("storyboard batch parser locks every shot to the selected scene and exact batch size", () => {
  const otherSceneProject = {
    scenes: [
      { id: "scene_01", name: "Scene 1" },
      { id: "scene_02", name: "Scene 2" }
    ],
    records: { storyboards: [] }
  };
  const mixed = storyboardBatch();
  mixed.shots[0].scene_id = "scene_02";
  assert.throws(
    () => parseStoryboardBatch(JSON.stringify(mixed), otherSceneProject, { targetSceneId: "scene_01" }),
    /must use the selected scene ID scene_01/i
  );
  const two = storyboardBatch();
  two.shots.push({
    ...two.shots[0],
    frame: 2,
    generation_prompt: "A distinct medium shot showing the same fictional Ethiopian man taking a deliberate step through the rain, shot at eye level on a 35mm lens with soft blue-hour fill and practical amber street lights, realistic cinematic film still, no text or logos."
  });
  assert.throws(
    () => parseStoryboardBatch(JSON.stringify(two), storyboardProject, { expectedShots: 10 }),
    /exactly 10 shots/i
  );
  assert.equal(
    parseStoryboardBatch(JSON.stringify(storyboardBatch()), storyboardProject, { expectedShots: 1 }).length,
    1
  );
});

test("storyboard scene selector lists existing scene IDs and escapes visible scene labels", () => {
  const projectWithScenes = {
    ...project,
    scenes: [
      { id: "scene_01", number: 1, name: "INT. ቤት", location: "Addis Ababa" },
      { id: "scene_02", number: 2, name: "<script>alert(1)</script>", location: "Night" }
    ]
  };
  const page = renderMovieStudio("am", projectWithScenes);
  assert.match(page, /<option value="scene_01">1 · INT\. ቤት · Addis Ababa<\/option>/);
  assert.match(page, /<option value="scene_02">2 · &lt;script&gt;alert\(1\)&lt;\/script&gt; · Night<\/option>/);
  assert.doesNotMatch(page, /<script>alert\(1\)<\/script>/);
});


test("feature-film coverage is not ready when all unique shots are concentrated in one scene", () => {
  const scenes = Array.from({ length: 3 }, (_, i) => ({
    id: "scene_" + (i + 1), number: i + 1, name: "Scene " + (i + 1),
    location: "Addis Ababa", time: "Day", summary: "Scene action " + (i + 1)
  }));
  const projectWithConcentratedShots = {
    scenes,
    records: {
      storyboards: Array.from({ length: 180 }, (_, i) => ({
        id: "board_" + i,
        sceneId: "scene_1",
        frame: i + 1,
        prompt: "A unique filmable cinematic shot showing a specific Ethiopian character action in a detailed location, with careful foreground and background framing, continuous wardrobe and prop details, natural human motion, a deliberate 35mm lens, motivated lighting, realistic skin texture, restrained color grading, and no text or logos. Variation " + i
      }))
    }
  };
  const plan = createStoryboardCoveragePlan(projectWithConcentratedShots, {
    targetDurationMinutes: 15,
    shotDurationSeconds: 5
  });
  assert.equal(plan.availableStoryboardShots, 180);
  assert.equal(plan.requiredShots, 180);
  assert.equal(plan.readyForFullDuration, false);
  assert.equal(plan.scenes[0].targetShots, 60);
  assert.equal(plan.scenes[0].missingShots, 0);
  assert.equal(plan.scenes[1].missingShots, 60);
  assert.equal(plan.scenes[2].missingShots, 60);
  assert.equal(plan.missingShots, 120);
});

test("feature-film coverage rejects targets with fewer shots than saved scenes", () => {
  const p = {
    scenes: Array.from({ length: 8 }, (_, i) => ({ id: "s" + i, name: "Scene " + i })),
    records: { storyboards: [] }
  };
  assert.throws(
    () => createStoryboardCoveragePlan(p, { targetDurationMinutes: 1, shotDurationSeconds: 10 }),
    /provide 6 shots for 8 saved scenes/i
  );
});

test("storyboard batch parser rejects English prompts with insufficient visual detail", () => {
  const brief = storyboardBatch({
    generation_prompt: "A man walks through rain at night. A cinematic shot with a camera and light."
  });
  assert.throws(() => parseStoryboardBatch(JSON.stringify(brief), storyboardProject), /at least 35 English words/i);
});


test("Movie Creator and storyboard requests pass only the tab-memory Hugging Face token to the backend", async () => {
  const source = await readFile(new URL("../movie-studio.js", import.meta.url), "utf8");
  assert.ok(source.includes('import { getHuggingFaceToken } from "./cloud-media-lab.js"'));
  assert.equal((source.match(/hfToken: getHuggingFaceToken\(\)/g) || []).length, 2);
  assert.doesNotMatch(source, /localStorage\.(?:setItem|getItem)\([^)]*hfToken/i);
});
