import assert from "node:assert/strict";
import { Client } from "@gradio/client";

const GRADIO_SPACES = [
  { name: "Image generation", space: "AhmedAbdelrazik/FLUX.1-schnell", endpoint: "/infer", minInputs: 6 },
  { name: "High-quality video generation", space: "Lightricks/LTX-2.5", endpoint: "/run", minInputs: 10, minOutputs: 4 },
  { name: "Video fallback", space: "petrovic111/wanvideo-studio", endpoint: "/generate_user_video", minInputs: 6, optional: true },
  { name: "Amharic voice generation", space: "Professor/epfl-light-tts-comparison", endpoint: "/generate", minInputs: 5 },
  { name: "Sound-effect generation", space: "OpenMOSS-Team/MOSS-SoundEffect-v2.0", endpoint: "/run_inference", minInputs: 6 },
];

const timeout = (ms, label) => new Promise((_, reject) => {
  const timer = setTimeout(() => reject(new Error(label + " timed out after " + ms + "ms")), ms);
  timer.unref?.();
});

async function connectAndInspect(item) {
  const started = Date.now();
  const client = await Promise.race([
    Client.connect(item.space),
    timeout(30000, item.name + " Space connection"),
  ]);
  const api = await Promise.race([
    client.view_api(),
    timeout(20000, item.name + " API inspection"),
  ]);
  const endpoints = api?.named_endpoints || {};
  const endpoint = endpoints[item.endpoint];
  assert.ok(endpoint, item.name + " does not expose " + item.endpoint + ". Available: " + Object.keys(endpoints).join(", "));
  const inputCount = Array.isArray(endpoint.parameters) ? endpoint.parameters.length : 0;
  assert.ok(inputCount >= item.minInputs,
    item.name + " input contract changed: expected at least " + item.minInputs + ", got " + inputCount);
  const outputCount = Array.isArray(endpoint.returns) ? endpoint.returns.length : 0;
  if (item.minOutputs) assert.ok(outputCount >= item.minOutputs,
    item.name + " output contract changed: expected at least " + item.minOutputs + ", got " + outputCount);
  return {
    name: item.name,
    space: item.space,
    endpoint: item.endpoint,
    inputs: inputCount,
    outputs: outputCount,
    connectedMs: Date.now() - started,
  };
}

async function inspectTextApi() {
  const url = "https://kenken999-gemma-4-e4b-it-gm.hf.space/openapi.json";
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, "Gemma text API OpenAPI should be available");
  const spec = await response.json();
  const chat = spec?.paths?.["/v1/chat/completions"]?.post;
  const models = spec?.paths?.["/v1/models"]?.get;
  assert.ok(chat, "Gemma Space must expose POST /v1/chat/completions");
  assert.ok(models, "Gemma Space must expose GET /v1/models");
  return {
    name: "Amharic film text generation",
    space: "kenken999/gemma-4-e4b-it-gm",
    endpoint: "POST /v1/chat/completions",
    modelDiscovery: "GET /v1/models",
    status: "API contract verified",
  };
}

const results = [];
for (const item of GRADIO_SPACES) {
  try {
    results.push(await connectAndInspect(item));
    console.log("PASS", item.name, item.endpoint);
  } catch (error) {
    const message = String(error?.message || error);
    const providerUnavailable = /received (401|403|404|503)|could not be accessed|not found|unauthorized/i.test(message);
    if (!item.optional || !providerUnavailable) throw error;
    results.push({
      name: item.name,
      space: item.space,
      endpoint: item.endpoint,
      status: "OPTIONAL_PROVIDER_UNAVAILABLE",
      reason: message.slice(0, 240)
    });
    console.warn("WARN optional provider unavailable; fallback is not accepted as working:", item.space, message.slice(0, 180));
  }
}
results.push(await inspectTextApi());
console.log("PASS", "Gemma 4 text API");
console.log(JSON.stringify({
  type: "provider-contract-smoke-test",
  inferenceExecuted: false,
  note: "These checks inspect public API availability and input/output schemas only; they do not submit prompts or allocate model GPU inference.",
  providers: results,
}, null, 2));
