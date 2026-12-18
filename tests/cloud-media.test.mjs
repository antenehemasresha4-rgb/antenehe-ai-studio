import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const cloudSource = await readFile(new URL("../cloud-media-lab.js", import.meta.url), "utf8");
import {
  getProvider,
  getLtxDimensions,
  validateCloudPrompt,
  findMediaFile,
  resolveGradioFileUrl,
  renderCloudMediaLab
} from "../cloud-media-lab.js";

test("cloud providers point to the inspected public Hugging Face Spaces", () => {
  assert.equal(getProvider("image").id, "AhmedAbdelrazik/FLUX.1-schnell");
  assert.equal(getProvider("image").api, "/infer");
  assert.equal(getProvider("video").id, "hugging-apps/wave-forcing");
  assert.equal(getProvider("video").api, "/generate");
  assert.equal(getProvider("video").host, "https://hugging-apps-wave-forcing.hf.space");
  assert.equal(getProvider("video").title, "WaveForcing 1.3B · 4-step");
  assert.equal(getProvider("video").license, "Apache-2.0");
  assert.equal(getProvider("video", "ltx25").id, "Lightricks/LTX-2.5");
  assert.equal(getProvider("video", "ltx25").api, "/run");
  assert.equal(getProvider("video", "ltx25").host, "https://lightricks-ltx-2-5.hf.space");
  assert.equal(getProvider("unknown"), null);
});

test("hosted Gradio connection prefers the direct Space URL and keeps the Space ID fallback", () => {
  assert.ok(cloudSource.includes("Client.connect(provider.host, options)"));
  assert.ok(cloudSource.includes("Client.connect(provider.id, options)"));
  assert.match(cloudSource, /Direct Space URL/);
});

test("cloud prompt validation trims whitespace and enforces a size cap", () => {
  assert.match(validateCloudPrompt("  "), /required/i);
  assert.equal(validateCloudPrompt("  cinematic scene  "), "");
  assert.match(validateCloudPrompt("x".repeat(3001)), /3,000/);
});

test("media output discovery finds nested Gradio image and video file records", () => {
  assert.equal(findMediaFile({ data: [{ url: "https://cdn.example/image.png", mime_type: "image/png" }] }).mediaType, "image");
  assert.equal(findMediaFile({ data: [{ video: { path: "/tmp/result.mp4", mime_type: "video/mp4" } }] }).mediaType, "video");
  assert.equal(findMediaFile({ data: ["no media here"] }), null);
});

test("mobile media page includes token safety notice and cloud modes", () => {
  const page = renderCloudMediaLab("am");
  assert.match(page, /cloudToken/);
  assert.match(page, /localStorage/);
  assert.match(page, /FLUX\.1 Schnell/);
  assert.match(page, /WaveForcing/);\n  assert.match(page, /LTX-2\.5/);
  assert.doesNotMatch(page, /Wan2\.2|wanvideo-studio|lighter fallback/i);
  assert.match(page, /cloudVideoEngine/);
  assert.equal((page.match(/<option value="wave4" selected/g)||[]).length,1);\n  assert.equal((page.match(/<option value="ltx25"/g)||[]).length,1);
  assert.doesNotMatch(page,/value="wan22"|Wan2\.2|wanvideo-studio/i);
  assert.match(page, /cloudLtxTerms/);
  assert.match(page, /cloudVideoAspect/);
  assert.match(page, /cloudAutoLength/);
  assert.match(page, /15 seconds|15 ሰከንድ/);
  assert.match(page, /cloudSourceImage/);
  assert.match(page, /የAI መለያ ግንኙነት/);
  assert.match(page, /<details class="panel cloud-auth">/);
  assert.match(page, /free ZeroGPU quota/i);
  assert.match(page, /localStorage\/IndexedDB\/Studio database/);
});


test("AI Media Lab keeps the primary workflow focused and moves implementation details behind disclosures", () => {
  const page = renderCloudMediaLab("am");
  assert.match(page, /ምን መፍጠር ትፈልጋለህ/);
  assert.match(page, /cloudPrompt/);
  assert.match(page, /cloud-advanced-options/);
  assert.match(page, /media-license/);
  assert.doesNotMatch(page, /Generation engine details|Advanced local workflow/);
});

test("LTX-2.5 output dimensions preserve source aspect ratio on the model's 64px grid", () => {
  assert.deepEqual(getLtxDimensions(1920, 1080, "source"), { height: 832, width: 1472 });
  assert.deepEqual(getLtxDimensions(1080, 1920, "source"), { height: 1472, width: 832 });
  assert.deepEqual(getLtxDimensions(100, 100, "landscape"), { height: 832, width: 1472 });
  assert.deepEqual(getLtxDimensions(100, 100, "portrait"), { height: 1472, width: 832 });
  const capped = getLtxDimensions(10000, 1000, "source");
  assert.equal(capped.height, 832);
  assert.equal(capped.width, 1536);
});

test("video output discovery identifies MP4 from path when Gradio omits MIME metadata", () => {
  assert.equal(findMediaFile({ path: "/tmp/gradio/result.mp4" }).mediaType, "video");
});


test("Gradio file URLs preserve absolute paths and resolve against the Space host", () => {
  const host = "https://lightricks-ltx-2-5.hf.space";
  assert.equal(resolveGradioFileUrl("https://cdn.example/output.mp4", host), "https://cdn.example/output.mp4");
  assert.equal(resolveGradioFileUrl("/gradio_api/file=/tmp/output.mp4", host), "https://lightricks-ltx-2-5.hf.space/gradio_api/file=/tmp/output.mp4");
  assert.equal(resolveGradioFileUrl("/tmp/output.mp4", host), "https://lightricks-ltx-2-5.hf.space/gradio_api/file=/tmp/output.mp4");
  assert.equal(resolveGradioFileUrl("tmp/output.mp4", host), "https://lightricks-ltx-2-5.hf.space/gradio_api/file=/tmp/output.mp4");
});


test("AI video offers local Final Editor handoff", () => {
  assert.match(cloudSource, /onGeneratedMedia\(blob/);
  assert.match(cloudSource, /onOpenEditor\?\.\(\)/);
});

test("LTX-2.5 public Space access is optional-token and requires explicit model license acceptance", () => {
  const page = renderCloudMediaLab("en");
  assert.match(page, /cloudLtxTokenLink/);
  assert.match(page, /A read-only token is optional/);
  assert.doesNotMatch(page, /Add your read-only token in Advanced connection/);
  assert.match(page, /optional/i);
  assert.match(page, /I agree to the full LTX-2.x Community License, including Attachment A and all use restrictions/);
});


test("WaveForcing is the free default and follows the inspected public Space API contract", () => {
  assert.match(cloudSource, /id: "hugging-apps\/wave-forcing"/);
  assert.match(cloudSource, /api: "\/generate"/);
  assert.match(cloudSource, /hugging-apps-wave-forcing\.hf\.space/);
  assert.match(cloudSource, /inputs = \[prompt\.value\.trim\(\), "4-step", duration, value\]/);
  assert.match(cloudSource, /client\.submit\(provider\.api, inputs\)/);
  assert.match(cloudSource, /WaveForcing-1\.3B · 832×480 · 16 FPS/);
});
test("LTX-2.5 remains an optional higher-quota alternative with its inspected API contract", () => {
  assert.match(cloudSource, /id: "Lightricks\/LTX-2\.5"/);
  assert.match(cloudSource, /api: "\/run"/);
  assert.match(cloudSource, /dimensions\.height, dimensions\.width,\s*duration, value, decoder, autoLength, false/);
  assert.match(cloudSource, /lightricks-ltx-2-5\.hf\.space/);
  assert.doesNotMatch(cloudSource, /chopperblu-ltx-2-5-demo/);
});


test("LTX-2.5 clearly separates synchronized soundtrack from Amharic speech generation", () => {
  const page = renderCloudMediaLab("en");
  assert.match(page, /WaveForcing creates silent 832×480 clips/);\n  assert.match(page, /Chatterbox Amharic TTS workflow/);
  assert.match(page, /Automatic lip-sync is not included/);
});


test("Gradio media jobs are consumed as async iterators, not Promise jobs", async () => {
  const { waitForGradioJob } = await import("../cloud-media-lab.js");
  const statuses = [];
  const job = {
    async *[Symbol.asyncIterator]() {
      yield { type: "status", stage: "pending", position: 2, eta: 4 };
      yield { type: "status", stage: "generating" };
      yield { type: "data", data: [ { path: "/tmp/result.mp4" } ] };
    },
    cancel() { throw new Error("Unexpected cancellation"); }
  };
  const result = await waitForGradioJob(job, state => statuses.push(state), 2);
  assert.deepEqual(result.data, [{ path: "/tmp/result.mp4" }]);
  assert.equal(statuses.length, 2);
  assert.equal(statuses[0].position, 2);
});

test("Gradio media job rejects provider status errors and missing data", async () => {
  const { waitForGradioJob } = await import("../cloud-media-lab.js");
  const failed = {
    async *[Symbol.asyncIterator]() {
      yield { type: "status", stage: "error", message: "GPU queue unavailable" };
    },
    cancel() {}
  };
  await assert.rejects(waitForGradioJob(failed, () => {}, 1), /GPU queue unavailable/);
  const empty = { async *[Symbol.asyncIterator]() {} };
  await assert.rejects(waitForGradioJob(empty, () => {}, 1), /without returning data/i);
});

test("all browser Gradio providers use the async-iterator adapter and do not call removed job methods", async () => {
  const audio = await readFile(new URL("../audio-studio.js", import.meta.url), "utf8");
  assert.match(cloudSource, /client\.submit\(provider\.api, inputs\)/);
  assert.match(cloudSource, /waitForGradioJob\(job/);
  assert.match(audio, /waitForGradioJob\(job/);
  assert.doesNotMatch(cloudSource + audio, /job\.result\(\)|job\.status\(\)/);
});


test("shared Hugging Face token UI explains tab-memory privacy and syncs the token for Movie Creator", () => {
  assert.ok(cloudSource.includes('token.addEventListener("input", () => setHuggingFaceToken(token.value))'));
  assert.match(cloudSource, /Movie Creator/);
  assert.match(cloudSource, /not saved to localStorage\/IndexedDB\/Studio database/i);
  assert.match(cloudSource, /forwards it to Hugging Face/);
  assert.doesNotMatch(cloudSource, /localStorage\.(?:setItem|getItem)\([^)]*hfToken/i);
});


test("image and video failures do not expose a public quota refund path", async () => {
  const source = await readFile(new URL("../cloud-media-lab.js", import.meta.url), "utf8");
  assert.match(source, /quotaAttemptCounted = true/);
  assert.match(source, /counts toward today/);
  assert.doesNotMatch(source, /releaseStudioUsage/);
});
