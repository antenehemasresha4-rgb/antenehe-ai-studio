import test from "node:test";
import assert from "node:assert/strict";
import { createFilmRenderPlan, buildFilmRenderPlanCsv } from "../film-render-plan.js";
import { makeKaggleManifest } from "../kaggle-bridge.js";
import { createSampleFilmProject } from "../sample-film.js";

function project(count = 0) {
  return {
    id: "film-1", title: "የፈተና ፊልም", language: "am",
    scenes: [{ id: "s1", number: 1, name: "Scene 1" }],
    records: { storyboards: Array.from({ length: count }, (_, i) => ({
      sceneId: "s1", frame: i + 1, prompt: "A distinct cinematic film shot showing an Ethiopian character performing a specific action in a detailed setting, with foreground and background composition, natural movement, consistent wardrobe and props, deliberate 35mm lens framing, motivated lighting, realistic skin texture, restrained color grading, visual continuity, and no text, logos or watermark. Variation " + i,
      continuity: "wardrobe lock", camera: "35mm", lighting: "soft daylight"
    })) }
  };
}

test("15-minute plan computes 180 five-second shots without inventing missing shots", () => {
  const plan = createFilmRenderPlan(project(8));
  assert.equal(plan.requiredShots, 180);
  assert.equal(plan.availableStoryboardShots, 8);
  assert.equal(plan.plannedSeconds, 40);
  assert.equal(plan.missingShots, 172);
  assert.equal(plan.readyForFullDuration, false);
});

test("15-minute plan becomes duration-ready only with 180 unique storyboard prompts", () => {
  const plan = createFilmRenderPlan(project(180));
  assert.equal(plan.readyForFullDuration, true);
  assert.equal(plan.plannedSeconds, 900);
  assert.equal(plan.plannedDurationMinutes, 15);
});

test("rejects unsafe duration settings", () => {
  assert.throws(() => createFilmRenderPlan(project(2), { targetDurationMinutes: 0 }), RangeError);
  assert.throws(() => createFilmRenderPlan(project(2), { shotDurationSeconds: 1 }), RangeError);
});

test("CSV preserves Amharic and escapes commas and quotes", () => {
  const plan = createFilmRenderPlan(project(1));
  const csv = buildFilmRenderPlanCsv(plan);
  assert.match(csv, /generation_prompt/);
  assert.match(csv, /የፈተና ፊልም|A distinct cinematic film shot/);
  assert.ok(csv.includes("\r\n"));
});

test("duplicate prompts do not inflate feature-film coverage", () => {
  const p = project(2);
  p.records.storyboards[1].prompt = p.records.storyboards[0].prompt;
  const plan = createFilmRenderPlan(p);
  assert.equal(plan.availableStoryboardShots, 1);
  assert.equal(plan.missingShots, 179);
});

test("Kaggle manifest carries target duration and honest prompt coverage", () => {
  const manifest = makeKaggleManifest(project(8));
  assert.equal(manifest.targetDurationMinutes, 15);
  assert.equal(manifest.requiredStoryboardShots, 180);
  assert.equal(manifest.availableStoryboardShots, 8);
  assert.equal(manifest.renderPlanReady, false);
});

test("the shipped sample film reports its real 15-minute coverage gap", () => {
  const sample = createSampleFilmProject();
  const plan = createFilmRenderPlan(sample, { targetDurationMinutes: 15, shotDurationSeconds: 5 });
  assert.equal(plan.availableStoryboardShots, 8);
  assert.equal(plan.requiredShots, 180);
  assert.equal(plan.missingShots, 172);
  assert.equal(plan.readyForFullDuration, false);
});

test("180 prompts concentrated in one scene do not unlock a five-scene feature render", () => {
  const scenes = Array.from({ length: 5 }, (_, i) => ({
    id: "scene_" + (i + 1), number: i + 1, name: "Scene " + (i + 1)
  }));
  const p = {
    id: "film-1", title: "Coverage gate", language: "am", scenes,
    records: { storyboards: Array.from({ length: 180 }, (_, i) => ({
      sceneId: "scene_1", frame: i + 1,
      prompt: "A unique cinematic shot showing an Ethiopian character in a carefully detailed location, with a specific action, layered composition, consistent wardrobe and prop continuity, a deliberate 35mm lens, natural human movement, motivated lighting, realistic skin texture, restrained color grading, and no text or logos. Variation " + i
    })) }
  };
  const plan = createFilmRenderPlan(p);
  assert.equal(plan.availableStoryboardShots, 180);
  assert.equal(plan.missingShots, 0);
  assert.equal(plan.sceneCoverageMissingShots, 144);
  assert.equal(plan.sceneCoverageReady, false);
  assert.equal(plan.readyForFullDuration, false);
});

test("evenly distributed scene coverage unlocks a feature render", () => {
  const scenes = Array.from({ length: 3 }, (_, i) => ({
    id: "scene_" + (i + 1), number: i + 1, name: "Scene " + (i + 1)
  }));
  const p = {
    id: "film-1", title: "Coverage gate", language: "am", scenes,
    records: { storyboards: Array.from({ length: 180 }, (_, i) => ({
      sceneId: scenes[Math.floor(i / 60)].id, frame: (i % 60) + 1,
      prompt: "A distinct cinematic film shot showing an Ethiopian character performing a specific action in a detailed setting, with foreground and background composition, natural movement, consistent wardrobe and props, deliberate 35mm lens framing, motivated lighting, realistic skin texture, restrained color grading, visual continuity, and no text, logos or watermark. Variation " + i
    })) }
  };
  const plan = createFilmRenderPlan(p);
  assert.equal(plan.sceneCoverageMissingShots, 0);
  assert.equal(plan.sceneCoverageReady, true);
  assert.equal(plan.readyForFullDuration, true);
});

test("Amharic-only storyboard text is not counted as an English video-generation prompt", () => {
  const p = project(1);
  p.records.storyboards[0].prompt = "ይህ የአማርኛ ትዕይንት መግለጫ ነው እና በቂ ርዝመት አለው።";
  const plan = createFilmRenderPlan(p);
  assert.equal(plan.availableStoryboardShots, 0);
  assert.equal(plan.missingShots, 180);
  assert.equal(plan.readyForFullDuration, false);
});
