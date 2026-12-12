import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/github-source-proxy.js", import.meta.url), "utf8");
const config = JSON.parse(await readFile(new URL("../wrangler.proxy.jsonc", import.meta.url), "utf8"));

test("public Worker proxies only the pinned immutable Studio source commit", () => {
  assert.match(source, /raw\.githubusercontent\.com\/antenehemasresha4-rgb\/antenehe-ai-studio\/64d45f8e219afccadc70e02d8ae3ad31cecc93bf/);
});

test("edge proxy has an explicit allowlist for every public application asset", () => {
  for (const asset of [
    "/index.html", "/app.js", "/styles.css", "/core.js",
    "/movie-studio.js", "/audio-studio.js", "/cloud-media-lab.js",
    "/video-editor.js", "/studio-auth.js", "/manifest.json", "/sw.js",
    "/assets/app-icon.svg", "/assets/app-icon-192.png", "/assets/app-icon-512.png",
    "/assets/apple-touch-icon.png",
    "/workflows/wan2.2-ti2v-5b-api.json", "/workflows/z-image-turbo-api.json"
  ]) assert.ok(source.includes(JSON.stringify(asset)), "missing allowed path: " + asset);
  assert.match(source, /if \(!ALLOWED\.has\(path\)\)/);
  assert.match(source, /status:404/);
});

test("edge proxy sets JavaScript MIME, security headers and service-worker scope", () => {
  assert.match(source, /text\/javascript; charset=utf-8/);
  assert.match(source, /X-Content-Type-Options/);
  assert.match(source, /Referrer-Policy/);
  assert.match(source, /Service-Worker-Allowed/);
  assert.match(source, /public, max-age=86400, immutable/);
  assert.doesNotMatch(source, /caches\.default|cache\.put/);
});

test("dedicated Wrangler config targets the public edge proxy", () => {
  assert.equal(config.name, "antenehe-ai-studio");
  assert.equal(config.main, "./src/github-source-proxy.js");
  assert.equal(config.workers_dev, true);
});
