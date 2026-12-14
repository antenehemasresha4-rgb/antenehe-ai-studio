import test from "node:test";
import assert from "node:assert/strict";
import { renderAudioStudio, validateSoundPrompt, validateVoiceText, findAudioPayload, wavBlob } from "../audio-studio.js";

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
  assert.match(page, /OmniVoice/);
  assert.match(page, /sfxGenerate/);
  assert.match(page, /MOSS/);
  assert.match(page, /Hugging Face Spaces/);
  assert.match(page, /ሰላም/);
});

test("Audio Studio output controls are independent and download-friendly", () => {
  const page = renderAudioStudio("en", {});
  assert.match(page, /voiceOutput/);
  assert.match(page, /sfxOutput/);
  assert.match(page, /audio-result/);
  assert.match(page, /permission before using another person's voice/i);
});


test("MOSS Gradio numpy audio tuple is recognized and wrapped as WAV", async () => {
  const pcm = new Float32Array([-1, -0.5, 0, 0.5, 1]);
  const payload = findAudioPayload([48000, pcm]);
  assert.equal(payload.sampleRate, 48000);
  assert.equal(payload.samples, pcm);
  const wav = wavBlob(payload.sampleRate, payload.samples);
  assert.equal(wav.type, "audio/wav");
  assert.equal(wav.size, 44 + pcm.length * 2);
  const bytes = new Uint8Array(await wav.arrayBuffer());
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), "RIFF");
  assert.equal(new TextDecoder().decode(bytes.slice(8, 12)), "WAVE");
});

test("MOSS stereo audio tuple is converted to 16-bit PCM and invalid rates are rejected", () => {
  const payload = findAudioPayload([24000, [[-1, 0], [1, 0.5]]]);
  assert.equal(payload.sampleRate, 24000);
  const wav = wavBlob(payload.sampleRate, payload.samples);
  assert.equal(wav.size, 44 + 2 * 2 * 2);
  assert.throws(() => wavBlob(0, [0, 0.1]), /sample rate/i);
  assert.throws(() => wavBlob(500000, [0, 0.1]), /sample rate/i);
});
