import test from "node:test";
import assert from "node:assert/strict";
import handler from "../netlify/functions/movie-ai.mjs";

function makeRequest({ method = "POST", origin = "https://studio.example", body = {} } = {}) {
  return new Request("https://studio.example/.netlify/functions/movie-ai", {
    method,
    headers: {
      host: "studio.example",
      origin,
      "content-type": "application/json"
    },
    body: method === "GET" || method === "HEAD" ? undefined : JSON.stringify(body)
  });
}

const authorizedContext = { user: { id: "test-user" } };
const validBody = {
  task: "screenplay",
  language: "am",
  system: "You are a professional Ethiopian film writer. Follow the locked character continuity and write in Ethiopic script.",
  prompt: "Write a short opening scene in Amharic."
};

test("movie AI endpoint only accepts POST requests", async () => {
  const response = await handler(makeRequest({ method: "GET" }), authorizedContext);
  assert.equal(response.status, 405);
});

test("movie AI endpoint requires an authenticated Netlify SSO identity", async () => {
  const response = await handler(makeRequest({ body: validBody }), {});
  assert.equal(response.status, 401);
});

test("movie AI endpoint rejects cross-origin requests", async () => {
  const response = await handler(makeRequest({ origin: "https://attacker.example", body: validBody }), authorizedContext);
  assert.equal(response.status, 403);
});

test("movie AI endpoint validates task, language and prompt before contacting the model", async () => {
  const invalid = await handler(makeRequest({ body: { ...validBody, task: "arbitrary-url" } }), authorizedContext);
  assert.equal(invalid.status, 400);
  const missingPrompt = await handler(makeRequest({ body: { ...validBody, prompt: " " } }), authorizedContext);
  assert.equal(missingPrompt.status, 400);
});

test("movie AI endpoint proxies a bounded request and returns generated text", async t => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://kenken999-gemma-4-e4b-it-gm.hf.space/v1/chat/completions");
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, "gemma-4-e4b");
    assert.equal(payload.max_tokens, 2048);
    assert.equal(payload.messages[0].role, "system");
    return new Response(JSON.stringify({
      model: "gemma-4-e4b",
      choices: [{ message: { content: "አንድ ሰው በማለዳ በሩን ከፈተ።" } }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  });
  const response = await handler(makeRequest({ body: validBody }), authorizedContext);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.match(body.content, /ሰው/);
});
