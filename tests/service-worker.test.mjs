import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");

test("service worker rotates the app-shell cache and versions mandatory browser assets", () => {
  assert.match(source, /antenehe-studio-shell-v34/);
  assert.match(source, /20261218-workflow-note-v34/);
});

test("app registers the same versioned service worker that the PWA shell ships", () => {
  assert.match(app, /register\("\.\/sw\.js\?v=20261218-workflow-note-v34"/);
});

test("source-only ComfyUI workflows are not precached by the cloud PWA", () => {
  assert.equal(source.includes("/workflows/"), false);
  assert.doesNotMatch(source, /OPTIONAL_ASSETS/);
});

test("service worker revalidates resources and checks CSS and JavaScript MIME types", () => {
  assert.match(source, /const freshRequest = isNavigation \? request : new Request\(request, \{ cache: "reload" \}\);/);
  assert.match(source, /path\.endsWith\("\.css"\).*type\.includes\("text\/css"\)/s);
  assert.match(source, /path\.endsWith\("\.js"\).*type\.includes\("javascript"\)/s);
});

test("service worker never uses index.html as a fallback for a failed CSS or JavaScript request", () => {
  assert.match(source, /if \(isNavigation\) \{[\s\S]*?caches\.match\("\.\/index\.html"\)/);
  assert.doesNotMatch(source, /catch\s*\([^)]*\)\s*=>\s*caches\.match\("\.\/index\.html"\)/);
  assert.match(source, /Studio asset unavailable while offline/);
});


test("service worker keeps canonical navigation entries for offline fallback", () => {
  assert.match(source, /const REQUIRED_ASSETS = \[\s*"\.\/",\s*"\.\/index\.html",/);
});


test("offline app shell precaches first-party modules and install icons", () => {
  for (const asset of [
    "./manifest.json", "./studio-auth.js", "./core.js", "./cloud-media-lab.js",
    "./movie-studio.js", "./audio-studio.js", "./video-editor.js",
    "./kaggle-bridge.js", "./film-render-plan.js", "./sample-film.js", "./assets/app-icon-192.png",
    "./assets/app-icon-512.png", "./assets/apple-touch-icon.png"
  ]) assert.ok(source.includes(JSON.stringify(asset)), "missing offline asset: " + asset);
});
