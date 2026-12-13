import test from "node:test";
import assert from "node:assert/strict";
import {
  getProvider,
  connectGradioProvider,
  validateGradioApiContract,
  getLtxDimensions,
  validateCloudPrompt,
  findMediaFile,
  resolveGradioFileUrl,
  renderCloudMediaLab
} from "../cloud-media-lab.js";

test("cloud providers point to the inspected public Hugging Face Spaces", () => {
  assert.equal(getProvider("image").id, "AhmedAbdelrazik/FLUX.1-schnell");
  assert.equal(getProvider("image").api, "/infer");
  assert.equal(getProvider("video").id, "Lightricks/LTX-2.5");
  assert.equal(getProvider("video").api, "/run");
  assert.equal(getProvider("video").host, "https://lightricks-ltx-2-5.hf.space");
  assert.equal(getProvider("video", "wan22").id, "petrovic111/wanvideo-studio");
  assert.equal(getProvider("video", "wan22").api, "/generate_user_video");
  assert.equal(getProvider("unknown"), null);
});

test("Gradio connections use the verified direct Space host, not Hub metadata lookup", async () => {
  const provider = getProvider("image");
  let called = null;
  const mockClient = {
    connect: async (source, options) => {
      called = { source, options };
      return { connected: true };
    }
  };
  const client = await connectGradioProvider(mockClient, provider, {});
  assert.deepEqual(client, { connected: true });
  assert.equal(called.source, "https://ahmedabdelrazik-flux-1-schnell.hf.space");
  assert.deepEqual(called.options, {});
  assert.throws(() => connectGradioProvider(mockClient, { host: "http://unsafe.example" }), /verified HTTPS/);
});

test("provider connection verification checks the real generation endpoint contract", () => {
  const provider = getProvider("image");
  const valid = { named_endpoints: { "/infer": { parameters: Array(6).fill({}) } } };
  assert.equal(validateGradioApiContract(valid, provider, "image").parameters.length, 6);
  assert.throws(
    () => validateGradioApiContract({ named_endpoints: {} }, provider, "image"),
    /generation endpoint.*unavailable/i
  );
  assert.throws(
    () => validateGradioApiContract({ named_endpoints: { "/infer": { parameters: Array(5).fill({}) } } }, provider, "image"),
    /incompatible input contract/i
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
  assert.equal(findMediaFile({ data: ["no media here"] }), null);
});

test("mobile media page includes token safety notice and cloud modes", () => {
  const page = renderCloudMediaLab("am");
  assert.match(page, /cloudToken/);
  assert.match(page, /localStorage/);
  assert.match(page, /FLUX\.1 Schnell/);
  assert.match(page, /LTX-2\.5/);
  assert.match(page, /Wan2\.2 TI2V-5B/);
  assert.match(page, /cloudVideoEngine/);
  assert.match(page, /cloudLtxTerms/);
  assert.match(page, /cloudVideoAspect/);
  assert.match(page, /cloudSourceImage/);
  assert.match(page, /Advanced connection/);
  assert.match(page, /<details class="panel cloud-auth">/);
  assert.doesNotMatch(page, /free quota|free account|ZeroGPU/i);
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


test("LTX-2.5 media generation requires an authenticated read token and explicit model license acceptance", () => {
  const page = renderCloudMediaLab("en");
  assert.match(page, /cloudLtxTokenLink/);
  assert.match(page, /read-only token/i);
  assert.match(page, /I agree to the full LTX-2.x Community License, including Attachment A and all use restrictions/);
});
