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
  assert.equal(getProvider("video").id, "ChopperBlu/ltx-2-5-demo");
  assert.equal(getProvider("video").api, "/generate_video");
  assert.equal(getProvider("video").prepareApi, "/prepare_prompt");
  assert.equal(getProvider("video").host, "https://chopperblu-ltx-2-5-demo.hf.space");
  assert.equal(getProvider("video").title, "LTX-2.5 Distilled");
  assert.equal(getProvider("video").id, "ChopperBlu/ltx-2-5-demo");
  assert.equal(getProvider("video").api, "/generate_video");
  assert.equal(getProvider("unknown"), null);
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
  assert.match(page, /LTX-2\.5/);
  assert.doesNotMatch(page, /Wan2\.2|wanvideo-studio|lighter fallback/i);
  assert.match(page, /cloudVideoEngine/);
  assert.equal((page.match(/<option value="ltx25"/g)||[]).length,1);
  assert.doesNotMatch(page,/value="wan22"|Wan2\.2|wanvideo-studio/i);
  assert.match(page, /cloudLtxTerms/);
  assert.match(page, /cloudVideoAspect/);
  assert.match(page, /cloudAutoLength/);
  assert.match(page, /15 seconds|15 ሰከንድ/);
  assert.match(page, /cloudSourceImage/);
  assert.match(page, /Advanced connection/);
  assert.match(page, /<details class="panel cloud-auth">/);
  assert.doesNotMatch(page, /free quota|free account/i);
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
  const host = "https://chopperblu-ltx-2-5-demo.hf.space";
  assert.equal(resolveGradioFileUrl("https://cdn.example/output.mp4", host), "https://cdn.example/output.mp4");
  assert.equal(resolveGradioFileUrl("/gradio_api/file=/tmp/output.mp4", host), "https://chopperblu-ltx-2-5-demo.hf.space/gradio_api/file=/tmp/output.mp4");
  assert.equal(resolveGradioFileUrl("/tmp/output.mp4", host), "https://chopperblu-ltx-2-5-demo.hf.space/gradio_api/file=/tmp/output.mp4");
  assert.equal(resolveGradioFileUrl("tmp/output.mp4", host), "https://chopperblu-ltx-2-5-demo.hf.space/gradio_api/file=/tmp/output.mp4");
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


test("LTX-2.5 client follows the inspected public Space API contract", () => {
  assert.match(cloudSource, /provider\.prepareApi/);
  assert.match(cloudSource, /dimensions\.width, dimensions\.height, duration, autoLength, value, false, decoder/);
  assert.match(cloudSource, /client\.submit\(provider\.api, inputs\)/);
  assert.doesNotMatch(cloudSource, /lightricks-ltx-2-5\.hf\.space|api: "\/run"/);
});


test("LTX-2.5 clearly separates synchronized soundtrack from Amharic speech generation", () => {
  const page = renderCloudMediaLab("en");
  assert.match(page, /spoken Amharic dialogue must be generated separately in Audio Studio with OmniVoice/);
  assert.match(page, /Automatic lip-sync is not included/);
});
