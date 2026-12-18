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
const AMHARIC_CONCEPT_MARKER = "AMHARIC_CONCEPT:";
const AMHARIC_NARRATION_MARKER = "AMHARIC_NARRATION:";
const ENGLISH_VIDEO_PROMPT_MARKER = "ENGLISH_VIDEO_PROMPT:";
const OMNIVOICE_QA_LICENSE_NOTICE = "Non-commercial QA only: upstream k2-fsa/OmniVoice base is CC-BY-NC-4.0; commercial use is not cleared.";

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

async function withTimeout(promise, timeoutMs, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(label + " timed out after " + Math.round(timeoutMs / 1000) + " seconds.")), timeoutMs);
        timer.unref?.();
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function connectSpace(host, space, label) {
  const options = { events: ["data", "status"], ...(HF_TOKEN ? { token: HF_TOKEN } : {}) };
  let directError;
  try {
    return await withTimeout(Client.connect(host, options), 30000, label + " direct Space URL");
  } catch (error) {
    directError = error;
  }
  try {
    return await withTimeout(Client.connect(space, options), 30000, label + " Space metadata fallback");
  } catch (fallbackError) {
    throw new Error(
      label + " connection failed. Direct URL: " + (directError?.message || String(directError)) +
      ". Space metadata fallback: " + (fallbackError?.message || String(fallbackError))
    );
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
  const versionMatch = coreText.match(/APP_VERSION\s*=\s*["']([^"']+)["']/);
  assert.ok(versionMatch, "Production core.js does not expose APP_VERSION.");
  const version = versionMatch[1];
  assert.match(version, /^\d+\.\d+\.\d+$/, "Production APP_VERSION is not semantic versioning.");
  const pwa = JSON.parse(manifestText);
  assert.equal(pwa.display, "standalone", "Production PWA manifest is not standalone.");
  log("production_pwa_pass", { version, homeStatus: home.status, coreStatus: core.status, manifestStatus: manifest.status });
  return version;
}

async function verifyGemmaAmharic() {
  const authSource = await readFile(path.join(root, "studio-auth.js"), "utf8");
  const urlMatch = authSource.match(/STUDIO_SUPABASE_URL\s*=\s*["']([^"']+)["']/);
  const keyMatch = authSource.match(/STUDIO_SUPABASE_PUBLISHABLE_KEY\s*=\s*["']([^"']+)["']/);
  assert.ok(urlMatch && keyMatch, "Public Supabase browser configuration could not be read.");
  const endpoint = urlMatch[1].replace(/\/$/, "") + "/functions/v1/studio-generate";
  const system = "አንተ በአማርኛ የሚጽፍ ሙያዊ የፊልም ደራሲ ነህ። ታሪኩን በተፈጥሯዊ አማርኛ እና በኢትዮጵያ ፊደል ጻፍ። የመጨረሻውን የቪዲዮ መግለጫ ብቻ በEnglish ጻፍ። የማታውቀውን እውነታ አትፍጠር።";
  const prompt = [
    "በአዲስ አበባ የሚካሄድ አጭር ሲኒማዊ ታሪክ ፍጠር።",
    "በትክክል እነዚህን ሦስት headings ተጠቀም፦",
    "AMHARIC_CONCEPT: ርዕስ፣ logline እና ቢያንስ 6 ሙሉ የአማርኛ ዓረፍተ ነገሮች ያሉት አጭር ታሪክ።",
    "AMHARIC_NARRATION: ለTTS የሚሆኑ 2–3 ተፈጥሯዊ እና ለመናገር ቀላል የአማርኛ ዓረፍተ ነገሮች፤ ከ350 ቁምፊ በታች።",
    "ENGLISH_VIDEO_PROMPT: 50–90 ቃላት ያሉት የcinematic video prompt። ምናባዊ 26-year-old Ethiopian man፣ medium-brown skin፣ short tightly curled black hair፣ trimmed goatee፣ expressive dark eyes፣ black hoodie እና dark jeans እንዲኖረው ግልጽ አድርግ። No real person, no reference face, no text, no logos, no watermark።",
    "ሌላ ማብራሪያ ወይም Markdown fence አትጨምር።"
  ].join("\n");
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
  const narrationStart = content.indexOf(AMHARIC_NARRATION_MARKER);
  const visualStart = content.indexOf(ENGLISH_VIDEO_PROMPT_MARKER);
  assert.ok(content.includes(AMHARIC_CONCEPT_MARKER), "Gemma omitted the Amharic concept section.");
  assert.ok(narrationStart > 0 && visualStart > narrationStart, "Gemma omitted the Amharic narration or English video prompt section.");
  const narration = content.slice(narrationStart + AMHARIC_NARRATION_MARKER.length, visualStart).trim().replace(/^[:\s*_#-]+/, "");
  const visualPrompt = content.slice(visualStart + ENGLISH_VIDEO_PROMPT_MARKER.length).trim().replace(/^[:\s*_#-]+/, "");
  assert.ok(narration.length >= 25 && narration.length <= 500, "Gemma narration is missing or outside the safe TTS length.");
  const visualWords = visualPrompt.split(/\s+/).filter(Boolean).length;
  assert.ok(visualWords >= 35 && visualPrompt.length <= 3000, "Gemma English video prompt is too short or too long.");
  assert.doesNotMatch(visualPrompt, /[\u1200-\u137F]/, "Video prompt must be English for the visual model.");
  await writeFile(path.join(outputDir, "gemma-amharic-concept.txt"), content + "\n");
  log("gemma_amharic_pass", {
    model: payload.model,
    chars: content.length,
    EthiopicCharacters: EthiopicCount,
    generationRounds: payload.generationRounds,
    narrationChars: narration.length,
    visualPromptWords: visualWords
  });
  return { narration, visualPrompt };
}

async function verifyOmniVoiceAmharic(narration) {
  const client = await connectSpace(VOICE_HOST, VOICE_SPACE, "OmniVoice Amharic");
  const job = client.submit("/generate", [
    "OmniVoice — Amharic specialist",
    "Amharic",
    null,
    "",
    narration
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

async function verifyLtxAndAssembleFilm(voicePath, visualPrompt, onStage = () => {}) {
  const client = await connectSpace(VIDEO_HOST, VIDEO_SPACE, "LTX-2.5");
  const job = client.submit("/run", [
    visualPrompt,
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
  const clipProbe = spawnSync("ffprobe", [
    "-v", "error", "-show_entries", "stream=codec_type,codec_name",
    "-of", "json", clipPath
  ], { encoding: "utf8", timeout: 30000 });
  if (clipProbe.status !== 0) throw new Error("ffprobe could not inspect the LTX-2.5 clip: " + String(clipProbe.stderr || "").slice(-500));
  const clipStreams = JSON.parse(clipProbe.stdout).streams || [];
  assert.ok(clipStreams.some(x => x.codec_type === "video"), "LTX-2.5 output has no video stream.");
  assert.ok(clipStreams.some(x => x.codec_type === "audio"), "LTX-2.5 output has no synchronized soundtrack.");
  log("ltx25_video_pass", { bytes: saved.bytes, streams: clipStreams });
  onStage("ltx25-video");

  const outputPath = path.join(outputDir, "antenehe-amharic-film-test.mp4");
  const ffmpeg = spawnSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y",
    "-stream_loop", "-1", "-i", clipPath,
    "-i", voicePath,
    "-filter_complex",
    "[0:a:0]volume=0.25[bed];[1:a:0]volume=1.0[voice];[bed][voice]amix=inputs=2:duration=shortest:dropout_transition=2[a]",
    "-map", "0:v:0", "-map", "[a]",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "28",
    "-c:a", "aac", "-b:a", "128k",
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
  onStage("ffmpeg-final-mp4");
}

const productionVersion = await verifyProductionPwa();

if (!HF_TOKEN) {
  const status = {
    status: "blocked",
    reason: "HF_TOKEN secret is not configured; live model inference was intentionally skipped to avoid consuming anonymous/shared ZeroGPU quota.",
    inferenceExecuted: false,
    completedStages: [],
    version: productionVersion,
    commercialUse: OMNIVOICE_QA_LICENSE_NOTICE
  };
  await writeFile(path.join(outputDir, "acceptance-status.json"), JSON.stringify(status, null, 2) + "\n");
  console.log("::warning::Live Amharic model checks skipped: no GitHub Actions HF_TOKEN secret is configured. No model inference was attempted.");
  log("LIVE_ACCEPTANCE_BLOCKED_NO_HF_TOKEN", status);
} else {
  const completedStages = [];
  let failedStage = "gemma-amharic";
  try {
    const generated = await verifyGemmaAmharic();
    completedStages.push("gemma-amharic");
    failedStage = "omnivoice-amharic";
    const voicePath = await verifyOmniVoiceAmharic(generated.narration);
    completedStages.push("omnivoice-amharic");
    failedStage = "ltx25-video-and-final-mp4";
    await verifyLtxAndAssembleFilm(voicePath, generated.visualPrompt, stage => completedStages.push(stage));
    const status = {
      status: "passed",
      version: productionVersion,
      inferenceExecuted: true,
      completedStages,
      commercialUse: OMNIVOICE_QA_LICENSE_NOTICE
    };
    await writeFile(path.join(outputDir, "acceptance-status.json"), JSON.stringify(status, null, 2) + "\n");
    log("LIVE_ACCEPTANCE_ALL_PASS", {
      outputDir,
      completedStages,
      commercialUse: OMNIVOICE_QA_LICENSE_NOTICE,
      generated: ["gemma-amharic-concept.txt", "antenehe-amharic-voice.wav", "antenehe-ai-scene.mp4", "antenehe-amharic-film-test.mp4"]
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/free Hugging Face GPU quota is temporarily exhausted|exceeded your zerogpu quota/i.test(message)) throw error;
    const status = {
      status: "blocked",
      reason: "Hugging Face free ZeroGPU quota was exhausted before the next model request could complete.",
      inferenceExecuted: completedStages.length > 0,
      completedStages,
      failedStage,
      version: productionVersion,
      commercialUse: OMNIVOICE_QA_LICENSE_NOTICE
    };
    await writeFile(path.join(outputDir, "acceptance-status.json"), JSON.stringify(status, null, 2) + "\n");
    console.log("::warning::Live Amharic acceptance blocked by the provider's free ZeroGPU quota. No paid compute was used.");
    log("LIVE_ACCEPTANCE_BLOCKED_QUOTA", status);
  }
}
