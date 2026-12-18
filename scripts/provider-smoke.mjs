import assert from "node:assert/strict";
import { Client } from "@gradio/client";

const GRADIO_SPACES = [
  { name: "Image generation", space: "AhmedAbdelrazik/FLUX.1-schnell", host: "https://ahmedabdelrazik-flux-1-schnell.hf.space", endpoint: "/infer", minInputs: 6 },
  { name: "Free WaveForcing video generation", space: "hugging-apps/wave-forcing", host: "https://hugging-apps-wave-forcing.hf.space", endpoint: "/generate", minInputs: 4, minOutputs: 2 },
  { name: "High-quality video generation", space: "Lightricks/LTX-2.5", host: "https://lightricks-ltx-2-5.hf.space", endpoint: "/run", minInputs: 10, minOutputs: 4 },
  { name: "Amharic voice generation", space: "Professor/epfl-light-tts-comparison", endpoint: "/generate", minInputs: 5 },
  { name: "Sound-effect generation", space: "OpenMOSS-Team/MOSS-SoundEffect-v2.0", endpoint: "/run_inference", minInputs: 6 },
];

const timeout = (ms, label) => new Promise((_, reject) => {
  const timer = setTimeout(() => reject(new Error(label + " timed out after " + ms + "ms")), ms);
  timer.unref?.();
});

async function connectAndInspect(item) {
  const started = Date.now();
  let client;
  if (item.host) {
    try {
      client = await Promise.race([
        Client.connect(item.host),
        timeout(30000, item.name + " direct Space URL connection"),
      ]);
    } catch {
      client = await Promise.race([
        Client.connect(item.space),
        timeout(30000, item.name + " Space metadata fallback"),
      ]);
    }
  } else {
    client = await Promise.race([
      Client.connect(item.space),
      timeout(30000, item.name + " Space connection"),
    ]);
  }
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

async function inspectGemmaSpace() {
  const item = { name: "Amharic film text generation", space: "huggingface-projects/gemma-4-e4b-it", endpoint: "/chat", minInputs: 11, minOutputs: 1 };
  return await connectAndInspect(item);
}

const results = [];
for (const item of GRADIO_SPACES) {
  results.push(await connectAndInspect(item));
  console.log("PASS", item.name, item.endpoint);
}
results.push(await inspectGemmaSpace());
console.log("PASS", "Official Gemma 4 Gradio chat API");
console.log(JSON.stringify({
  type: "provider-contract-smoke-test",
  inferenceExecuted: false,
  note: "These checks inspect public API availability and input/output schemas only; they do not submit prompts or allocate model GPU inference.",
  providers: results,
}, null, 2));
