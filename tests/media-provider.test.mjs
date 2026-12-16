import test from "node:test";
import assert from "node:assert/strict";
import { getProvider, getLtxDimensions, findMediaFile, resolveGradioFileUrl } from "../cloud-media-lab.js";

test("video generation always uses the verified official LTX-2.5 Space", () => {
  const provider = getProvider("video");
  assert.equal(provider.id, "Lightricks/LTX-2.5");
  assert.equal(provider.api, "/run");
  assert.equal(provider.host, "https://lightricks-ltx-2-5.hf.space");
  assert.equal(getProvider("video", "wan22").id, "Lightricks/LTX-2.5");
});

test("image generation uses the inspected FLUX.1 Schnell Space", () => {
  const provider = getProvider("image");
  assert.equal(provider.id, "AhmedAbdelrazik/FLUX.1-schnell");
  assert.equal(provider.api, "/infer");
});

test("LTX dimensions preserve landscape and portrait aspect within supported 64px grid", () => {
  assert.deepEqual(getLtxDimensions(16, 9), { height: 832, width: 1472 });
  assert.deepEqual(getLtxDimensions(9, 16), { height: 1472, width: 832 });
  assert.deepEqual(getLtxDimensions(16, 9, "portrait"), { height: 1472, width: 832 });
});

test("provider output traversal finds a returned MP4 file", () => {
  const file = findMediaFile({ data: [{ video: { path: "/tmp/film.mp4", mime_type: "video/mp4" } }] });
  assert.equal(file.path, "/tmp/film.mp4");
  assert.equal(file.mediaType, "video");
});

test("Gradio temporary file paths resolve against the verified Space host", () => {
  assert.equal(
    resolveGradioFileUrl("/tmp/film.mp4", "https://lightricks-ltx-2-5.hf.space"),
    "https://lightricks-ltx-2-5.hf.space/gradio_api/file=/tmp/film.mp4"
  );
});
