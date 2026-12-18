import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const workflow = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const smoke = await readFile(new URL("../scripts/live-acceptance-smoke.mjs", import.meta.url), "utf8");

test("live Amharic acceptance is a one-time explicitly tagged main-push test", () => {
  assert.ok(workflow.includes("contains(github.event.head_commit.message, '[live-acceptance]')"));
  assert.match(workflow, /name: Run live Amharic AI acceptance test/);
  assert.match(workflow, /name: Upload live Amharic acceptance artifacts/);
  assert.match(workflow, /timeout-minutes: 20/);
});

test("live acceptance verifies the deployed PWA version dynamically instead of pinning an obsolete release", () => {
  assert.ok(smoke.includes("APP_VERSION"));
  assert.ok(smoke.includes("coreText.match(/APP_VERSION"));
  assert.ok(smoke.includes("return version;"));
  assert.doesNotMatch(smoke, /version:\s*["']0\.13\.5["']/);
  assert.doesNotMatch(smoke, /0\.13\.4/);
});

test("live acceptance connects directly to the inspected Space hosts before metadata fallback", () => {
  assert.ok(smoke.includes("connectSpace(VOICE_HOST, VOICE_SPACE"));
  assert.ok(smoke.includes("connectSpace(VIDEO_HOST, VIDEO_SPACE"));
  assert.ok(smoke.includes("Client.connect(host, options)"));
  assert.ok(smoke.includes("Client.connect(space, options)"));
  assert.ok(smoke.includes("Direct URL:"));
});

test("live acceptance connects Gemma Amharic writing to TTS narration and video prompt generation", () => {
  for (const required of [
    "studio-generate",
    "huggingface-projects/gemma-4-e4b-it",
    "AMHARIC_CONCEPT_MARKER",
    "AMHARIC_NARRATION_MARKER",
    "ENGLISH_VIDEO_PROMPT_MARKER",
    "verifyOmniVoiceAmharic(generated.narration)",
    "verifyLtxAndAssembleFilm(voicePath, generated.visualPrompt, stage => completedStages.push(stage))"
  ]) assert.ok(smoke.includes(required), "Missing end-to-end acceptance stage: " + required);
});

test("final acceptance preserves LTX soundtrack while mixing Amharic narration and verifies MP4 codecs", () => {
  assert.ok(smoke.includes("amix=inputs=2"));
  assert.ok(smoke.includes("volume=0.25"));
  assert.ok(smoke.includes("antenehe-amharic-film-test.mp4"));
  assert.ok(smoke.includes('x.codec_name === "h264"'));
  assert.ok(smoke.includes('x.codec_name === "aac"'));
});

test("quota-blocked acceptance records completed stages instead of falsely claiming no inference ran", () => {
  assert.ok(smoke.includes("completedStages"));
  assert.ok(smoke.includes("CC-BY-NC-4.0"));
  assert.ok(smoke.includes("commercialUse: OMNIVOICE_QA_LICENSE_NOTICE"));
  assert.ok(smoke.includes("inferenceExecuted: completedStages.length > 0"));
  assert.ok(smoke.includes("failedStage"));
  assert.ok(smoke.includes("LIVE_ACCEPTANCE_BLOCKED_QUOTA"));
});

test("live acceptance uses an optional read-only HF token without persisting or printing it", () => {
  assert.ok(smoke.includes("process.env.HF_TOKEN"));
  assert.ok(smoke.includes("hfToken: HF_TOKEN"));
  assert.ok(smoke.includes("LIVE_ACCEPTANCE_BLOCKED_NO_HF_TOKEN"));
  assert.ok(smoke.includes("LIVE_ACCEPTANCE_BLOCKED_QUOTA"));
  assert.doesNotMatch(smoke, /service_role|Workers Paid|paid API|billing endpoint/i);
});
