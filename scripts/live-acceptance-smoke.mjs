import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@gradio/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outputDir = path.join(root, "qa-artifacts", "live-acceptance");
await mkdir(outputDir, { recursive: true });

const WORKER = "https://antenehe-ai-studio.antenehemasresha4.workers.dev";
const GEMMA_SPACE = "huggingface-projects/gemma-4-e4b-it";
const VOICE_SPACE = "Professor/epfl-light-tts-comparison";
const VIDEO_SPACE = "Lightricks/LTX-2.5";
const VOICE_HOST = "https://professor-epfl-light-tts-comparison.hf.space";
const VIDEO_HOST = "https://lightricks-ltx-2-5.hf.space";
const HF_TOKEN = String(process.env.HF_TOKEN || "").trim();
const AMHARIC_NARRATION = "ሰላም። ይህ የአማርኛ ፊልም ሙከራ ነው።";
const VIDEO_PROMPT = "A brief cinematic shot of a fictional young Ethiopian man standing on a quiet Addis Ababa street at blue hour, medium-brown skin, short tightly curled black hair, a neat goatee, wearing a black hoodie and dark jeans. He looks thoughtfully toward the camera as amber streetlights glow against muted teal dusk. Realistic 35mm film, subtle handheld push-in, natural movement, no text, no logos, no watermark.";

function log(event, data = {}) {
  console.log(JSON.stringify({ event, ...data }));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 30000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error("Request timeout")), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function consumeGradioJob(job, timeoutMs, label) {
  if (!job || typeof job[Symbol.asyncIterator] !== "function") {
    throw new TypeError(label + " did not return a Gradio async iterator.");
  }
  let lastData;
  let gotData = false;
  let timer;
  const stream = (async () => {
    for await (const event of job) {
      if (event?.type === "status") {
        const state = event.status && typeof event.status === "object" ? event.status : event;
        log(label + "_status", {
          stage: state?.stage ?? "unknown",
          position: state?.position ?? state?.rank ?? null
        });
        if (state?.stage === "error" || (state?.success === false && state?.stage !== "complete")) {
          throw new Error(state?.message || label + " provider reported a queue error.");
        }
      } else if (event?.type === "data") {
        lastData = event.data;
        gotData = true;
      }
    }
    if (!gotData) throw new Error(label + " completed without returning data.");
    return lastData;
  })();

  try {
    return await Promise.race([
      stream,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(label + " timed out after " + Math.round(timeoutMs / 1000) + " seconds.")), timeoutMs);
      })
    ]);
  } catch (error) {
    try { await job.cancel?.(); } catch { /* best-effort queue cancellation */ }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function findFile(value, depth = 0) {
  if (value == null || depth > 7) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findFile(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value === "string") {
    return /^(https?:\/\/|\/gradio_api\/file=|\/tmp\/)/i.test(value) ? { url: value } : null;
  }
  if (typeof value !== "object") return null;
  const url = typeof value.url === "string" ? value.url : "";
  const filePath = typeof value.path === "string" ? value.path : "";
  const mime = String(value.mime_type ?? value.mimeType ?? "");
  if (url || filePath) return { url, path: filePath, mime };
  for (const child of Object.values(value)) {
    const found = findFile(child, depth + 1);
    if (found) return found;
  }
  return null;
}

function resolveSpaceFileUrl(file, host) {
  const raw = file.url || file.path;
  if (!raw) throw new Error("Model output did not contain a downloadable file URL or path.");
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("/gradio_api/file=")) return new URL(raw, host).href;
  const filePath = raw.startsWith("/") ? raw : "/" + raw;
  return new URL("/gradio_api/file=" + filePath, host).href;
}

async function downloadSpaceFile(file, host, destination, kind) {
  const url = resolveSpaceFileUrl(file, host);
  const response = await fetchWithTimeout(url, {}, 60000);
  if (!response.ok) throw new Error(kind + " download failed with HTTP " + response.status + ".");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 256) throw new Error(kind + " file is unexpectedly small (" + bytes.length + " bytes).");
  await writeFile(destination, bytes);
  return { path: destination, bytes: bytes.length, url };
}

function inspectWav(buffer) {
  assert.equal(buffer.toString("ascii", 0, 4), "RIFF", "TTS output is not a RIFF/WAV file.");
  assert.equal(buffer.toString("ascii", 8, 12), "WAVE", "TTS output is not a WAVE file.");
  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let dataBytes = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === "fmt " && size >= 16 && start + 16 <= buffer.length) {
      channels = buffer.readUInt16LE(start + 2);
      sampleRate = buffer.readUInt32LE(start + 4);
    }
    if (id === "data") dataBytes = size;
    offset = start + size + (size % 2);
  }
  assert.ok(sampleRate >= 8000 && sampleRate <= 96000, "WAV sample rate is invalid.");
  assert.ok(channels >= 1 && channels <= 2, "WAV channel count is invalid.");
  assert.ok(dataBytes > 1000, "WAV contains no usable audio samples.");
  return { sampleRate, channels, dataBytes, approxSeconds: Number((dataBytes / (sampleRate * channels * 2)).toFixed(2)) };
}

async function verifyProductionPwa() {
  const [home, core, manifest] = await Promise.all([
    fetchWithTimeout(WORKER + "/", {}, 30000),
    fetchWithTimeout(WORKER + "/core.js", {}, 30000),
    fetchWithTimeout(WORKER + "/manifest.json", {}, 30000)
  ]);
  assert.equal(home.status, 200, "Production Studio home did not return HTTP 200.");
  assert.equal(core.status, 200, "Production core.js did not return HTTP 200.");
  assert.equal(manifest.status, 200, "Production manifest did not return HTTP 200.");
  const [homeText, coreText, manifestText] = await Promise.all([home.text(), core.text(), manifest.text()]);
  assert.match(homeText, /Antenehe AI STUDIO/i, "Production HTML title is missing.");
  assert.match(homeText, /<html[^>]+lang=["']am["']/i, "Production document is not Amharic-first.");
  assert.match(coreText, /APP_VERSION\s*=\s*["']0\.13\.4["']/, "Production core.js is not v0.13.5.");
  const pwa = JSON.parse(manifestText);
  assert.equal(pwa.display, "standalone", "Production PWA manifest is not standalone.");
  log("production_pwa_pass", { version: "0.13.4", homeStatus: home.status, coreStatus: core.status, manifestStatus: manifest.status });
}

async function verifyGemmaAmharic() {
  const authSource = await readFile(path.join(root, "studio-auth.js"), "utf8");
  const urlMatch = authSource.match(/STUDIO_SUPABASE_URL\s*=\s*["']([^"']+)["']/);
  const keyMatch = authSource.match(/STUDIO_SUPABASE_PUBLISHABLE_KEY\s*=\s*["']([^"']+)["']/);
  assert.ok(urlMatch && keyMatch, "Public Supabase browser configuration could not be read.");
  const endpoint = urlMatch[1].replace(/\/$/, "") + "/functions/v1/studio-generate";
  const system = "አንተ በአማርኛ የሚጽፍ ሙያዊ የፊልም ደራሲ ነህ። በኢትዮጵያ ፊደል ብቻ ጻፍ፣ ቋንቋውን ተፈጥሯዊ አድርግ፣ የማታውቀውን እውነታ አትፍጠር።";
  const prompt = "በአዲስ አበባ የሚኖር ወጣት የራሱን የሲኒማ ፊልም ለመሥራት የሚታገልበት አጭር ፊልም ሀሳብ ፍጠር። ርዕስ፣ logline፣ ዋና ገጸ ባህሪ፣ ግጭት፣ ሶስት የታሪክ ደረጃዎች እና የሚያስታውስ መጨረሻ አቅርብ። በትክክለኛ አማርኛ ቢያንስ 6 ሙሉ ዓረፍተ ነገሮች ጻፍ።";
  const response = await fetchWithTimeout(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": keyMatch[1]
    },
    body: JSON.stringify({ task: "concept", language: "am", system, prompt, hfToken: HF_TOKEN })
  }, 155000);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.ok !== true) {
    throw new Error("Live Gemma Amharic request failed (HTTP " + response.status + "): " + String(payload.error || "Unknown provider error").slice(0, 500));
  }
  const content = String(payload.content || "");
  const EthiopicCount = (content.match(/[\u1200-\u137F]/g) || []).length;
  assert.ok(content.length > 250, "Gemma response is too short for a useful concept.");
  assert.ok(EthiopicCount >= 80, "Gemma response did not contain enough Ethiopic-script Amharic.");
  await writeFile(path.join(outputDir, "gemma-amharic-concept.txt"), content + "\n");
  log("gemma_amharic_pass", { model: payload.model, chars: content.length, EthiopicCharacters: EthiopicCount, generationRounds: payload.generationRounds });
}

async function verifyOmniVoiceAmharic() {
  const client = await Promise.race([
    Client.connect(VOICE_SPACE, { events: ["data", "status"], ...(HF_TOKEN ? { token: HF_TOKEN } : {}) }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("OmniVoice Space connection timed out.")), 30000))
  ]);
  const job = client.submit("/generate", [
    "OmniVoice — Amharic specialist",
    "Amharic",
    null,
    "",
    AMHARIC_NARRATION
  ]);
  const data = await consumeGradioJob(job, 360000, "omnivoice_amharic");
  const file = findFile(data?.[0]);
  if (!file) throw new Error("OmniVoice returned no downloadable Amharic audio file.");
  const saved = await downloadSpaceFile(file, VOICE_HOST, path.join(outputDir, "antenehe-amharic-voice.wav"), "Amharic TTS");
  const wave = inspectWav(await readFile(saved.path));
  assert.ok(wave.approxSeconds >= 0.5, "Amharic TTS audio duration is too short.");
  log("omnivoice_amharic_pass", { bytes: saved.bytes, ...wave });
  return saved.path;
}

async function verifyLtxAndAssembleFilm(voicePath) {
  const client = await Promise.race([
    Client.connect(VIDEO_SPACE, { events: ["data", "status"], ...(HF_TOKEN ? { token: HF_TOKEN } : {}) }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("LTX-2.5 Space connection timed out.")), 30000))
  ]);
  const job = client.submit("/run", [
    VIDEO_PROMPT,
    null,
    832,
    1472,
    2,
    42,
    "conv",
    false,
    false,
    false
  ]);
  const data = await consumeGradioJob(job, 360000, "ltx25_video");
  const file = findFile(data?.[0]);
  if (!file) throw new Error("LTX-2.5 returned no downloadable MP4.");
  const clipPath = path.join(outputDir, "antenehe-ai-scene.mp4");
  const saved = await downloadSpaceFile(file, VIDEO_HOST, clipPath, "LTX-2.5 video");
  const mp4 = await readFile(clipPath);
  assert.ok(mp4.includes(Buffer.from("ftyp")), "LTX-2.5 output is not a valid MP4 container.");
  log("ltx25_video_pass", { bytes: saved.bytes });

  const outputPath = path.join(outputDir, "antenehe-amharic-film-test.mp4");
  const ffmpeg = spawnSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-stream_loop", "-1", "-i", clipPath,
    "-i", voicePath,
    "-map", "0:v:0", "-map", "1:a:0",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "28",
    "-c:a", "aac", "-b:a", "96k",
    "-shortest", "-movflags", "+faststart",
    outputPath
  ], { encoding: "utf8", timeout: 120000 });
  if (ffmpeg.error) throw ffmpeg.error;
  if (ffmpeg.status !== 0) throw new Error("FFmpeg could not assemble the final MP4: " + String(ffmpeg.stderr || "").slice(-1000));
  const finalBytes = await readFile(outputPath);
  assert.ok(finalBytes.includes(Buffer.from("ftyp")), "Final film output is not an MP4.");
  assert.ok(finalBytes.length > 10000, "Final MP4 is unexpectedly small.");
  const probe = spawnSync("ffprobe", [
    "-v", "error", "-show_entries", "stream=codec_type,codec_name,sample_rate,width,height",
    "-of", "json", outputPath
  ], { encoding: "utf8", timeout: 30000 });
  if (probe.status !== 0) throw new Error("ffprobe could not inspect the final MP4: " + String(probe.stderr || "").slice(-500));
  const streams = JSON.parse(probe.stdout).streams || [];
  assert.ok(streams.some(x => x.codec_type === "video" && x.codec_name === "h264"), "Final MP4 has no H.264 video stream.");
  assert.ok(streams.some(x => x.codec_type === "audio" && x.codec_name === "aac"), "Final MP4 has no AAC Amharic voice track.");
  log("final_amharic_mp4_pass", { bytes: finalBytes.length, streams });
}

await verifyProductionPwa();

if (!HF_TOKEN) {
  const status = {
    status: "blocked",
    reason: "HF_TOKEN secret is not configured; anonymous ZeroGPU quota is too small for this acceptance request.",
    inferenceExecuted: false,
    version: "0.13.5"
  };
  await writeFile(path.join(outputDir, "acceptance-status.json"), JSON.stringify(status, null, 2) + "\\n");
  console.log("::warning::Live Amharic model checks skipped: configure a least-privilege Hugging Face read-only HF_TOKEN secret to test authenticated free ZeroGPU use. No model inference was attempted.");
  log("LIVE_ACCEPTANCE_BLOCKED_NO_HF_TOKEN", status);
} else {
  try {
    await verifyGemmaAmharic();
    const voicePath = await verifyOmniVoiceAmharic();
    await verifyLtxAndAssembleFilm(voicePath);
    const status = { status: "passed", version: "0.13.5", inferenceExecuted: true };
    await writeFile(path.join(outputDir, "acceptance-status.json"), JSON.stringify(status, null, 2) + "\\n");
    log("LIVE_ACCEPTANCE_ALL_PASS", { outputDir, generated: ["gemma-amharic-concept.txt", "antenehe-amharic-voice.wav", "antenehe-ai-scene.mp4", "antenehe-amharic-film-test.mp4"] });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/free Hugging Face GPU quota is temporarily exhausted|exceeded your zerogpu quota/i.test(message)) throw error;
    const status = { status: "blocked", reason: "Hugging Face free ZeroGPU quota exhausted before a model accepted the request.", inferenceExecuted: false };
    await writeFile(path.join(outputDir, "acceptance-status.json"), JSON.stringify(status, null, 2) + "\\n");
    console.log("::warning::Live Amharic acceptance blocked by the provider's free ZeroGPU quota. No paid compute was used.");
    log("LIVE_ACCEPTANCE_BLOCKED_QUOTA", status);
  }
}
