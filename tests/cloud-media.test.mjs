import test from "node:test";
import assert from "node:assert/strict";
import {
  getProvider,
  validateCloudPrompt,
  findMediaFile,
  renderCloudMediaLab
} from "../cloud-media-lab.js";

test("cloud providers point to the inspected public Hugging Face Spaces", () => {
  assert.equal(getProvider("image").id, "AhmedAbdelrazik/FLUX.1-schnell");
  assert.equal(getProvider("image").api, "/infer");
  assert.equal(getProvider("video").id, "petrovic111/wanvideo-studio");
  assert.equal(getProvider("video").api, "/generate_user_video");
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
  assert.match(page, /Wan2\.2 TI2V-5B/);
  assert.match(page, /cloudSourceImage/);
  assert.match(page, /Advanced connection \(optional\)/);
  assert.match(page, /<details class="panel cloud-auth">/);
  assert.doesNotMatch(page, /free quota|free account|ZeroGPU/i);
});
