import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/github-source-proxy.js", import.meta.url), "utf8");
const config = JSON.parse(await readFile(new URL("../wrangler.proxy.jsonc", import.meta.url), "utf8"));

test("public Worker proxies only the pinned immutable Studio source commit", () => {
  assert.match(source, /raw\.githubusercontent\.com\/antenehemasresha4-rgb\/antenehe-ai-studio\/fe370e728fe002fb94d81f7c35d642089863616e/);
});

test("edge proxy has an explicit allowlist for every public application asset", () => {
  for (const asset of [
    "/index.html", "/app.js", "/styles.css", "/core.js",
    "/movie-studio.js", "/audio-studio.js", "/cloud-media-lab.js",
    "/video-editor.js", "/studio-auth.js", "/film-render-plan.js", "/manifest.json", "/sw.js",
    "/assets/app-icon.svg", "/assets/app-icon-192.png", "/assets/app-icon-512.png",
    "/assets/apple-touch-icon.png"
  ]) assert.ok(source.includes(JSON.stringify(asset)), "missing allowed path: " + asset);
  assert.doesNotMatch(source, /\/workflows\/(?:wan2\.2-ti2v-5b-api|z-image-turbo-api)\.json/);
  assert.match(source, /if \(!ALLOWED\.has\(path\)\)/);
  assert.match(source, /status:404/);
});

test("edge proxy sets JavaScript MIME, security headers and edge-cache lifetimes", () => {
  assert.match(source, /text\/javascript; charset=utf-8/);
  assert.match(source, /X-Content-Type-Options/);
  assert.match(source, /Referrer-Policy/);
  assert.match(source, /Service-Worker-Allowed/);
  assert.match(source, /caches\?\.default/);
  assert.match(source, /cache\.put/);
  assert.match(source, /__studio_source/);
  assert.match(source, /const CACHE_REV/);
  assert.match(source, /public, max-age=86400/);
  assert.match(source, /public, max-age=300/);
});

test("dedicated Wrangler config targets the public edge proxy", () => {
  assert.equal(config.name, "antenehe-ai-studio");
  assert.equal(config.main, "./src/github-source-proxy.js");
  assert.equal(config.workers_dev, true);
});


test("edge proxy replaces upstream GitHub sandbox CSP with an app-compatible policy", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("<!doctype html><title>studio</title>", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "Content-Security-Policy-Report-Only": "sandbox"
    }
  });
  try {
    const response = await (await import("../src/github-source-proxy.js")).default.fetch(
      new Request("https://antenehe-ai-studio.antenehemasresha4.workers.dev/")
    );
    const policy = response.headers.get("Content-Security-Policy") || "";
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Security-Policy-Report-Only"), null);
    assert.match(policy, /default-src 'self'/);
    assert.match(policy, /script-src 'self' https:\/\/esm\.sh/);
    assert.match(policy, /style-src 'self' 'unsafe-inline'/);
    assert.doesNotMatch(policy, /sandbox|default-src 'none'/);
    assert.equal(response.headers.get("Content-Type"), "text/html; charset=utf-8");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("edge proxy returns app MIME types without inheriting raw-source sandbox policy", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("body", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; sandbox"
    }
  });
  try {
    const proxy = (await import("../src/github-source-proxy.js")).default;
    const css = await proxy.fetch(new Request("https://antenehe-ai-studio.antenehemasresha4.workers.dev/styles.css"));
    const js = await proxy.fetch(new Request("https://antenehe-ai-studio.antenehemasresha4.workers.dev/app.js"));
    assert.equal(css.headers.get("Content-Type"), "text/css; charset=utf-8");
    assert.equal(js.headers.get("Content-Type"), "text/javascript; charset=utf-8");
    assert.doesNotMatch(css.headers.get("Content-Security-Policy") || "", /sandbox|default-src 'none'/);
    assert.doesNotMatch(js.headers.get("Content-Security-Policy") || "", /sandbox|default-src 'none'/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("edge cache serves pinned application assets on repeat requests", async () => {
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;
  const entries = new Map();
  let originCalls = 0;
  globalThis.caches = {
    default: {
      match: async key => entries.get(key.url)?.clone() || null,
      put: async (key, response) => { entries.set(key.url, response.clone()); }
    }
  };
  globalThis.fetch = async () => {
    originCalls += 1;
    return new Response("cached app module", { status: 200, headers: { "Content-Type": "text/javascript" } });
  };
  try {
    const proxy = (await import("../src/github-source-proxy.js")).default;
    const request = new Request("https://antenehe-ai-studio.antenehemasresha4.workers.dev/app.js");
    const first = await proxy.fetch(request);
    const second = await proxy.fetch(request);
    assert.equal(await first.text(), "cached app module");
    assert.equal(await second.text(), "cached app module");
    assert.equal(originCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalCaches === undefined) delete globalThis.caches;
    else globalThis.caches = originalCaches;
  }
});
