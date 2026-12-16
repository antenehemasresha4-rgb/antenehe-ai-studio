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
  const space = "huggingface-projects/gemma-4-e4b-it";
  const started = Date.now();
  const client = await Promise.race([
    Client.connect(space),
    timeout(30000, "Gemma 4 Space connection"),
  ]);
  const api = await Promise.race([
    client.view_api(),
    timeout(20000, "Gemma 4 API inspection"),
  ]);
  const endpoint = api?.named_endpoints?.["/chat"];
  assert.ok(endpoint, "Official Gemma 4 Space must expose /chat");
  const inputCount = Array.isArray(endpoint.parameters) ? endpoint.parameters.length : 0;
  assert.ok(inputCount >= 11, "Gemma /chat contract changed: expected at least 11 inputs, got " + inputCount);
  return {
    name: "Amharic film text generation",
    space,
    endpoint: "POST /gradio_api/call/chat",
    inputs: inputCount,
    status: "API contract verified without inference",
    connectedMs: Date.now() - started,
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
