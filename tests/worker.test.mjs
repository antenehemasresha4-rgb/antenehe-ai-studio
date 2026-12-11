import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";
import holdWorker from "../src/hold-worker.js";

function request(path, method = "GET") {
  return new Request("https://preview.example.workers.dev" + path, {
    method,
    headers: { origin: "https://preview.example.workers.dev" }
  });
}

test("Worker delegates regular app requests to static assets", async () => {
  let received;
  const env = { ASSETS: { fetch: async req => {
    received = req.url;
    return new Response("studio-shell", { status: 200 });
  } } };
  const response = await worker.fetch(request("/"), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "studio-shell");
  assert.equal(received, "https://preview.example.workers.dev/");
});

test("Worker routes Movie AI only in the private preview environment", async () => {
  const response = await worker.fetch(request("/api/movie-ai", "POST"), {
    APP_MODE: "private-preview",
    ASSETS: { fetch: async () => new Response("asset") }
  });
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /Cloudflare Access authentication/);
});

test("Worker keeps Movie AI disabled on production configuration", async () => {
  const response = await worker.fetch(request("/api/movie-ai", "POST"), {
    APP_MODE: "production-disabled",
    ASSETS: { fetch: async () => new Response("asset") }
  });
  assert.equal(response.status, 404);
});

test("Worker fails clearly when static assets binding is missing", async () => {
  const response = await worker.fetch(request("/"), {});
  assert.equal(response.status, 503);
});

test("Production hold Worker serves static placeholder and blocks API routes", async () => {
  const api = await holdWorker.fetch(request("/api/movie-ai", "POST"), {
    ASSETS: { fetch: async () => new Response("asset") }
  });
  assert.equal(api.status, 404);
  const home = await holdWorker.fetch(request("/"), {
    ASSETS: { fetch: async () => new Response("holding-page") }
  });
  assert.equal(await home.text(), "holding-page");
});
