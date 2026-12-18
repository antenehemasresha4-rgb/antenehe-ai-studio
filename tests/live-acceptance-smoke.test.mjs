import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const workflow = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const smoke = await readFile(new URL("../scripts/live-acceptance-smoke.mjs", import.meta.url), "utf8");

test("live Amharic acceptance is a one-time explicitly tagged main-push test", () => {
  assert.ok(workflow.includes("contains(github.event.head_commit.message, '[live-acceptance]')"));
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

test("live acceptance uses an optional read-only HF token without persisting or printing it", () => {
  assert.ok(smoke.includes("process.env.HF_TOKEN"));
  assert.ok(smoke.includes("hfToken: HF_TOKEN"));
  assert.ok(smoke.includes("LIVE_ACCEPTANCE_BLOCKED_NO_HF_TOKEN"));
  assert.ok(smoke.includes("LIVE_ACCEPTANCE_BLOCKED_QUOTA"));
  assert.doesNotMatch(smoke, /service_role|Workers Paid|paid API|billing endpoint/i);
});
