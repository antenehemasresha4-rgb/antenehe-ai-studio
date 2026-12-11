import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/movie-ai.js";

const goodBody = {
  task: "concept",
  language: "am",
  system: "You are a professional Ethiopian film director and screenwriter.",
  prompt: "Create a short Amharic film concept with a clear dramatic conflict."
};
function request(body = goodBody, overrides = {}) {
  return new Request("https://preview.example.pages.dev/api/movie-ai", {
    method: "POST",
    headers: { origin: "https://preview.example.pages.dev", "content-type": "application/json", ...overrides },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

test("Cloudflare Movie API requires POST", async () => {
  const response = await onRequest({ request: new Request("https://preview.example.pages.dev/api/movie-ai") , env: { CF_PAGES_BRANCH: "feature/platinum-film-studio-v1" } });
  assert.equal(response.status, 405);
});

test("Cloudflare Movie API is disabled outside the dedicated preview branch", async () => {
  const response = await onRequest({ request: request(), env: { CF_PAGES_BRANCH: "main" } });
  assert.equal(response.status, 404);
});

test("Cloudflare Movie API rejects cross-origin requests", async () => {
  const response = await onRequest({ request: request(goodBody, { origin: "https://attacker.example" }), env: { CF_PAGES_BRANCH: "feature/platinum-film-studio-v1" } });
  assert.equal(response.status, 403);
});

test("Cloudflare Movie API validates task and language before upstream request", async () => {
  const bad = await onRequest({ request: request({ ...goodBody, task: "shell" }), env: { CF_PAGES_BRANCH: "feature/platinum-film-studio-v1" } });
  assert.equal(bad.status, 400);
  assert.match((await bad.json()).error, /Unknown movie task/);
});

test("Cloudflare Movie API proxies bounded requests and returns text", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify({
      model: "gemma-4-e4b",
      choices: [{ message: { content: "የተፈጠረ የፊልም ሀሳብ" } }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await onRequest({ request: request(), env: { CF_PAGES_BRANCH: "feature/platinum-film-studio-v1", HF_TOKEN: "hf_test_read_only" } });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.content, "የተፈጠረ የፊልም ሀሳብ");
    assert.equal(captured.url, "https://kenken999-gemma-4-e4b-it-gm.hf.space/v1/chat/completions");
    assert.equal(captured.options.headers.authorization, "Bearer hf_test_read_only");
    const sent = JSON.parse(captured.options.body);
    assert.equal(sent.messages[0].role, "system");
    assert.equal(sent.messages[1].role, "user");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cloudflare Movie API refuses oversized requests", async () => {
  const response = await onRequest({
    request: request(goodBody, { "content-length": "120000" }),
    env: { CF_PAGES_BRANCH: "feature/platinum-film-studio-v1" }
  });
  assert.equal(response.status, 413);
});
