import { cpSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "dist");
const files = [
  "index.html",
  "styles.css",
  "app.js",
  "studio-auth.js",
  "core.js",
  "cloud-media-lab.js",
  "movie-studio.js",
  "audio-studio.js",
  "video-editor.js",
  "kaggle-bridge.js",
  "film-render-plan.js",
  "sample-film.js",
  "manifest.json",
  "sw.js"
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const deploymentBranch = process.env.WORKERS_CI_BRANCH || process.env.CF_PAGES_BRANCH || "";
if (deploymentBranch === "cloudflare-production-hold") {
  cpSync(resolve(root, "cloudflare-hold.html"), resolve(out, "index.html"));
  console.log("Cloudflare production branch is intentionally a neutral holding page.");
  process.exit(0);
}
for (const file of files) cpSync(resolve(root, file), resolve(out, file));
cpSync(resolve(root, "assets"), resolve(out, "assets"), { recursive: true });
// Local ComfyUI workflow templates remain source-only, not part of the cloud-first PWA.
console.log("Cloudflare Workers PWA assets built successfully in dist/.");
