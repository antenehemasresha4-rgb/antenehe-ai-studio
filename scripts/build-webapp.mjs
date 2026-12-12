// Builds dist-webapp/studio.html: a self-contained single-file Studio.
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const patchRemoteImports = {
  name: "patch-remote-imports",
  setup(builder) {
    builder.onLoad({ filter: /kaggle-bridge\.js$/ }, args => ({
      contents: readFileSync(args.path, "utf8").replace("await import(ZIP_MODULE)", 'await import("jszip")'),
      loader: "js"
    }));
    builder.onLoad({ filter: /video-editor\.js$/ }, args => ({
      contents: readFileSync(args.path, "utf8")
        .replace("import(CANVAS_URL)", 'import("@webav/av-canvas")')
        .replace("import(CLIP_URL)", 'import("@webav/av-cliper")'),
      loader: "js"
    }));
    builder.onLoad({ filter: /studio-auth\.js$/ }, () => ({
      // The standalone single-file edition is offline-only. It provides a clear
      // account notice while preserving all local editor and project features.
      contents: `
        export const STUDIO_SUPABASE_PUBLISHABLE_KEY = "";
        export const STUDIO_GENERATE_URL = "";
        export const STUDIO_QUOTA_URL = "";
        export async function initStudioAuth() {
          const overlay = document.querySelector("#accountOverlay");
          const note = document.querySelector("#accountNotice");
          const showOfflineNotice = () => {
            if (overlay) overlay.hidden = false;
            if (note) note.textContent = "Account sign-in and cloud AI require the hosted online Studio. Local editing and project tools remain available offline.";
          };
          document.querySelector("#accountButton")?.addEventListener("click", showOfflineNotice);
          document.querySelector("#accountClose")?.addEventListener("click", () => { if (overlay) overlay.hidden = true; });
          document.querySelector("#accountSignIn")?.addEventListener("click", showOfflineNotice);
          document.querySelector("#accountSignUp")?.addEventListener("click", showOfflineNotice);
          return { ready: true, connected: false, user: null, role: "public" };
        }
        export function setStudioAuthLanguage() {}
        export async function getStudioAccessToken() { return null; }
        export async function reserveStudioUsage() { return { allowed: false, reason: "signin" }; }
      `,
      loader: "js"
    }));;
  }
};

const result = await build({
  entryPoints: ["app.js"], bundle: true, write: false, format: "iife",
  minify: true, target: "es2022", legalComments: "none", plugins: [patchRemoteImports],
  define: { "process.env.NODE_ENV": '"production"' }
});
const rawJs = result.outputFiles[0].text;
const js = rawJs.replace(/<\/script/gi, "<\\/script");
const leftoverCloseTags = (js.match(/<\/script/gi) || []).length;
if (leftoverCloseTags) throw new Error("Unescaped </script> sequence remains in standalone bundle.");
let html = readFileSync("index.html", "utf8");
const css = readFileSync("styles.css", "utf8");
html = html
  .replace(/\s*<link rel="manifest"[^>]*>/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, "<style>" + css + "</style>")
  .replace('<script type="module" src="./app.js"></script>', () => "<script>" + js + "</script>");
const bundleTagStart = html.indexOf("<script>");
const bundleTagEnd = html.indexOf("</script>", bundleTagStart);
const inlineEndOffset = bundleTagEnd - bundleTagStart - 8;
console.log("SINGLE_FILE_SCRIPT_BOUNDARY", JSON.stringify({
  bundleLength: js.length,
  inlineLength: inlineEndOffset,
  unescapedCloseTags: leftoverCloseTags,
  moduleTagRemainder: html.indexOf('<script type="module" src="./app.js">'),
  closeContext: js.slice(Math.max(0, inlineEndOffset - 350), inlineEndOffset + 350),
  htmlAfterClose: html.slice(bundleTagEnd, bundleTagEnd + 240),
  allCloseTagVariants: js.match(/<[^>]{0,20}script[^>]{0,20}>/gi)?.slice(0, 30) || []
}));
mkdirSync("dist-webapp", { recursive: true });
writeFileSync("dist-webapp/studio.html", html);
console.log("dist-webapp/studio.html", (html.length / 1048576).toFixed(2), "MB");
