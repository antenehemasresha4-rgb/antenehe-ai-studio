import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { renderAudioStudio, validateSoundPrompt, validateVoiceText } from "../audio-studio.js";

test("Amharic voice validation accepts Ethiopic text and rejects empty or oversized input", () => {
  assert.equal(validateVoiceText("ሰላም፣ እንዴት ነህ?"), "");
  assert.match(validateVoiceText("  "), /Enter Amharic dialogue/i);
  assert.match(validateVoiceText("x".repeat(3001)), /3,000 characters/i);
});

test("sound effect validation enforces prompt and 1–30 second range", () => {
  assert.equal(validateSoundPrompt("Rain on a metal roof", 8), "");
  assert.match(validateSoundPrompt("", 8), /Describe the sound effect/i);
  assert.match(validateSoundPrompt("Rain", 0), /between 1 and 30/i);
  assert.match(validateSoundPrompt("Rain", 31), /between 1 and 30/i);
  assert.match(validateSoundPrompt("x".repeat(1001), 8), /1,000 characters/i);
});

test("Audio Studio renders in-app TTS, optional reference voice and SFX controls", () => {
  const page = renderAudioStudio("am", { pendingVoiceText: "ሰላም" });
  assert.match(page, /voiceText/);
  assert.match(page, /voiceReferenceAudio/);
  assert.match(page, /voiceGenerate/);
  assert.match(page, /OmniVoice/);\n  assert.match(page, /CC-BY-NC-4\\.0/);\n  assert.match(page, /Non-commercial test only/);\n  assert.match(page, /voiceNonCommercialAck/);\n  assert.match(page, /voiceReferenceConsent/);
  assert.match(page, /ወደ Final Editor timeline/);
  assert.match(renderAudioStudio("en", {}), /Final Editor timeline/);
  assert.match(page, /sfxGenerate/);
  assert.match(page, /MOSS/);
  assert.match(page, /የአማርኛ Voice እና Sound FX/);
  assert.match(renderAudioStudio("en", {}), /remote audio services/i);
  assert.match(page, /provider-settings/);
  assert.doesNotMatch(page, /free|ZeroGPU/i);
  assert.match(page, /ሰላም/);
});

test("Audio Studio output controls are independent and download-friendly", () => {
  const page = renderAudioStudio("en", {});
  assert.match(page, /voiceOutput/);
  assert.match(page, /sfxOutput/);
  assert.match(page, /audio-result/);
  assert.match(page, /permission before using another person's voice/i);
});

test("Amharic TTS client follows the live EPFL Space generate contract", async () => {
  const source = await readFile(new URL("../audio-studio.js", import.meta.url), "utf8");
  assert.match(source, /Professor\/epfl-light-tts-comparison/);
  assert.match(source, /client\.submit\("\/generate", \[/);
  assert.match(source, /"OmniVoice — Amharic specialist",\s*"Amharic",\s*referenceFile/);
  assert.match(source, /findAudioPayload\(result\?\.data\?\.\[0\]\)/);
  assert.match(source, /VOICE_HOST/);\n  assert.match(source, /voiceNonCommercialAck/);
  const guardIndex = source.indexOf('if (!$("#voiceNonCommercialAck")?.checked)');
  const quotaIndex = source.indexOf('reserveStudioUsage("voice")');
  assert.ok(guardIndex >= 0 && quotaIndex > guardIndex, "Non-commercial acknowledgement must be checked before quota reservation.");\n  assert.match(source, /voiceReferenceConsent/);\n  assert.match(source, /Non-commercial testing only/);
});


test("voice and sound effects use Gradio's documented async iterator stream", async () => {
  const source = await readFile(new URL("../audio-studio.js", import.meta.url), "utf8");
  assert.match(source, /waitForGradioJob\(job/);
  assert.match(source, /events: \["data", "status"\]/);
  assert.doesNotMatch(source, /job\.result\(\)|job\.status\(\)/);
});


test("voice and sound-effect attempts are counted without a public quota-refund endpoint", async () => {
  const source = await readFile(new URL("../audio-studio.js", import.meta.url), "utf8");
  assert.match(source, /let quotaAttemptCounted = false;/);
  assert.match(source, /quotaAttemptCounted = true;/);
  assert.match(source, /counts toward today/);
  assert.doesNotMatch(source, /releaseStudioUsage/);
});


test("audio Spaces prefer direct public origins and fall back to Space IDs", async () => {
  const source = await readFile(new URL("../audio-studio.js", import.meta.url), "utf8");
  assert.match(source, /Client\.connect\(host, options\)/);
  assert.match(source, /Client\.connect\(space, options\)/);
  assert.match(source, /getClient\(VOICE_SPACE, VOICE_HOST, currentToken\)/);
  assert.match(source, /getClient\(SFX_SPACE, SFX_HOST, currentToken\)/);
});
