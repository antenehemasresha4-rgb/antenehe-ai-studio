import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [manifestText, html, app, sw, core, pkg] = await Promise.all([
  read("manifest.json"),
  read("index.html"),
  read("app.js"),
  read("sw.js"),
  read("core.js"),
  read("package.json")
]);
const manifest = JSON.parse(manifestText);

test("PWA manifest defines a stable standalone install identity", () => {
  assert.equal(manifest.id, "./");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(manifest.display_override, ["standalone", "minimal-ui"]);
  assert.equal(manifest.prefer_related_applications, false);
  assert.equal(manifest.short_name, "Antenehe AI");
});

test("manifest provides install icons for Android and maskable launchers", () => {
  assert.ok(manifest.icons.some(icon => icon.sizes === "192x192" && icon.type === "image/png"));
  assert.ok(manifest.icons.some(icon => icon.sizes === "512x512" && icon.purpose === "any"));
  assert.ok(manifest.icons.some(icon => icon.sizes === "512x512" && icon.purpose === "maskable"));
});

test("HTML declares Android and Apple home-screen app metadata", () => {
  assert.match(html, /rel="manifest" href="\.\/manifest\.json"/);
  assert.match(html, /name="mobile-web-app-capable" content="yes"/);
  assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(html, /name="apple-mobile-web-app-title" content="Antenehe AI"/);
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /id="offlineBanner"/);
});

test("home and settings expose a bilingual install panel with manual browser instructions", () => {
  assert.match(app, /function renderInstallPanel\(/);
  assert.equal((app.match(/renderInstallPanel\(\)/g) || []).length >= 3, true);
  assert.match(app, /Android · Chrome/);
  assert.match(app, /iPhone \/ iPad · Safari/);
  assert.match(app, /Add to Home Screen/);
  assert.match(app, /Open as Web App/);
});

test("Android browsers can invoke the native install prompt with a manual fallback", () => {
  assert.match(app, /addEventListener\("beforeinstallprompt"/);
  assert.match(app, /event\.preventDefault\(\)/);
  assert.match(app, /await installEvent\.prompt\(\)/);
  assert.match(app, /installEvent\.userChoice/);
  assert.match(app, /addEventListener\("appinstalled"/);
  assert.match(app, /data-install-app/);
});

test("offline banner is explicit that AI generation still requires connectivity", () => {
  assert.match(app, /function syncConnectionStatus\(/);
  assert.match(app, /AI generation requires internet/);
  assert.match(app, /የርቀት ሞዴሎች Internet ይፈልጋሉ/);
});

test("service worker precaches all first-party modules required to open the studio offline", () => {
  assert.match(sw, /antenehe-studio-shell-v32/);
  assert.match(sw, /styles\.css\?v=20261218-portrait-crop-v32/);
  assert.match(sw, /app\.js\?v=20261218-portrait-crop-v32/);
  for (const asset of [
    "./index.html", "./manifest.json", "./studio-auth.js", "./core.js",
    "./cloud-media-lab.js", "./movie-studio.js", "./audio-studio.js",
    "./video-editor.js", "./kaggle-bridge.js", "./film-render-plan.js", "./sample-film.js",
    "./assets/app-icon-192.png", "./assets/app-icon-512.png", "./assets/apple-touch-icon.png"
  ]) assert.ok(sw.includes(JSON.stringify(asset)), "offline shell missing " + asset);
});

test("release version is consistent across app core and package metadata", () => {
  assert.match(core, /APP_VERSION = "0\.14\.3"/);
  assert.equal(JSON.parse(pkg).version, "0.14.3");
});


test("release ZIP name and uploaded artifact follow the package version", async () => {
  const workflow = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  assert.match(workflow, /id: release[\s\S]*?STUDIO_VERSION: \$\{\{ steps\.release\.outputs\.version \}\}/);
  assert.match(workflow, /Antenehe-AI-STUDIO-v\$STUDIO_VERSION-FULL\.zip/);
  assert.match(workflow, /name: Antenehe-AI-STUDIO-v\$\{\{ steps\.release\.outputs\.version \}\}-FULL/);
  assert.match(workflow, /path: artifacts\/Antenehe-AI-STUDIO-v\$\{\{ steps\.release\.outputs\.version \}\}-FULL\.zip/);
  assert.doesNotMatch(workflow, /v0\.9\.0-FULL/);
});
