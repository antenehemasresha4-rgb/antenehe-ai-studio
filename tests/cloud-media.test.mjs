import test from "node:test";
import assert from "node:assert/strict";
import {
  getProvider,
  getProviderApi,
  buildLtxVideoInputs,
  validateCloudPrompt,
  findMediaFile,
  findGeneratedMedia,
  resolveCloudFileUrl,
  renderCloudMediaLab
} from "../cloud-media-lab.js";

test("cloud providers point to the inspected public Hugging Face Spaces", () => {
  assert.equal(getProvider("image").id, "AhmedAbdelrazik/FLUX.1-schnell");
  assert.equal(getProvider("image").api, "/infer");
  assert.equal(getProvider("video").id, "Shimti/shimti-ltx-video");
  assert.equal(getProvider("video").api, "/text_to_video");
  assert.equal(getProvider("video").imageApi, "/image_to_video");
  assert.equal(getProviderApi("video"), "/text_to_video");
  assert.equal(getProviderApi("video", { hasSourceImage: true }), "/image_to_video");
  assert.equal(getProviderApi("image"), "/infer");
  assert.equal(getProvider("video").host, "https://shimti-shimti-ltx-video.hf.space");
  const page = renderCloudMediaLab("en", {});
  assert.match(page, /LTX-Video \(quota-limited fallback\)/);
  assert.match(page, /Primary free video path: Kaggle Film Factory/);
  assert.doesNotMatch(page, /Wan2\\.2/);
  assert.equal(getProvider("unknown"), null);
});

test("video generation reads the first Gradio output, not the returned seed", () => {
  const result = { data: [{ path: "/tmp/generated.mp4", mime_type: "video/mp4" }, 44] };
  assert.equal(findGeneratedMedia(result).mediaType, "video");
  assert.equal(findGeneratedMedia({ data: [42, "no media"] }), null);
});

test("media file paths resolve through Gradio's file route on the trusted Space", () => {
  const provider = getProvider("video");
  assert.equal(
    resolveCloudFileUrl({ path: "/tmp/generated.mp4" }, provider),
    "https://shimti-shimti-ltx-video.hf.space/gradio_api/file=%2Ftmp%2Fgenerated.mp4"
  );
  assert.throws(
    () => resolveCloudFileUrl({ url: "https://evil.example/file.mp4" }, provider),
    /trusted HTTPS Hugging Face hosts/i
  );
  assert.throws(
    () => resolveCloudFileUrl({ url: "http://shimti-shimti-ltx-video.hf.space/file.mp4" }, provider),
    /trusted HTTPS Hugging Face hosts/i
  );
});

test("cloud prompt validation trims whitespace and enforces a size cap", () => {
  assert.match(validateCloudPrompt("  "), /required/i);
  assert.equal(validateCloudPrompt("  cinematic scene  "), "");
  assert.match(validateCloudPrompt("x".repeat(3001)), /3,000/);
});

test("media output discovery finds nested Gradio image and video file records", () => {
  assert.equal(findMediaFile({ data: [{ url: "https://cdn.example/image.png", mime_type: "image/png" }] }).mediaType, "image");
  assert.equal(findMediaFile({ data: [{ video: { path: "/tmp/result.mp4", mime_type: "video/mp4" } }] }).mediaType, "video");
  assert.equal(findMediaFile({ path: "/tmp/result-no-mime.mp4" }).mediaType, "video");
  assert.equal(findMediaFile({ data: ["no media here"] }), null);
});

test("mobile media page includes token safety notice and cloud modes", () => {
  const page = renderCloudMediaLab("am");
  assert.match(page, /cloudToken/);
  assert.match(page, /localStorage/);
  assert.match(page, /FLUX\.1 Schnell/);
  assert.match(page, /LTX-Video/);
  assert.match(page, /cloudSourceImage/);
  assert.match(page, /cloudVideoRatio/);
  assert.match(page, /text-to-video/i);
});

test("LTX video input mapping uses the verified Gradio signature and portrait dimensions", () => {
  const inputs = buildLtxVideoInputs({ prompt: "cinematic test", ratio: "portrait", duration: 2, seed: 42 });
  assert.equal(inputs.length, 13);
  assert.equal(inputs[0], "cinematic test");
  assert.equal(inputs[2], "");
  assert.equal(inputs[4], 896);
  assert.equal(inputs[5] / inputs[4], 512 / 896); // true 9:16 portrait
  assert.equal(inputs[5], 512);
  assert.equal(inputs[6], "text-to-video");
  assert.equal(inputs[7], 2);
  assert.equal(inputs[8], 9);
  assert.equal(inputs[9], 42);
  const imageInputs = buildLtxVideoInputs({ prompt: "animate", sourceFile: "/tmp/start.png", ratio: "landscape", duration: 99, seed: -1 });
  assert.equal(imageInputs[2], "/tmp/start.png");
  assert.equal(imageInputs[4], 512);
  assert.equal(imageInputs[5], 896);
  assert.equal(imageInputs[6], "image-to-video");
  assert.equal(imageInputs[7], 8.5);
  assert.equal(imageInputs[9], 0);
});
