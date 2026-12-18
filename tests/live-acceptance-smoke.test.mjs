import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const workflow = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const smoke = await readFile(new URL("../scripts/live-acceptance-smoke.mjs", import.meta.url), "utf8");

test("live Amharic acceptance is a one-time explicitly tagged main-push test", () => {
  assert.match(workflow, /contains\(github\.event\.head_commit\.message, '\\[live-acceptance\\]'\)/);
  assert.match(workflow, /name: Run live Amharic AI acceptance test/);
  assert.match(workflow, /name: Upload live Amharic acceptance artifacts/);
});

test("live acceptance covers the deployed PWA, Gemma Amharic writing, OmniVoice, LTX and H.264/AAC mux", () => {
  for (const required of [
    "antenehe-ai-studio.antenehemasresha4.workers.dev",
    "studio-generate",
    "huggingface-projects/gemma-4-e4b-it",
    "Professor/epfl-light-tts-comparison",
    "OmniVoice — Amharic specialist",
    "Lightricks/LTX-2.5",
    "ffmpeg",
    "antenehe-amharic-film-test.mp4",
    "APP_VERSION"
  ]) assert.ok(smoke.includes(required), "Missing live acceptance check: " + required);
});

test("live acceptance does not use paid APIs or request a Hugging Face token", () => {
  assert.doesNotMatch(smoke, /HF_TOKEN|hf_[A-Za-z0-9]{20,}|service_role/i);
  assert.doesNotMatch(smoke, /Workers Paid|paid API|billing endpoint/i);
});
