// Builds dist-webapp/studio.html: a self-contained single-file Studio.
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { Script } from "node:vm";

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
  }
};

const result = await build({
  entryPoints: ["app.js"], bundle: true, write: false, format: "iife",
  minify: true, target: "es2022", legalComments: "none", plugins: [patchRemoteImports],
  define: { "process.env.NODE_ENV": '"production"' }
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
// Parse the exact inline bundle before embedding it into HTML so startup syntax errors fail during build.
new Script(js, { filename: "dist-webapp/studio.inline.js" });
let html = readFileSync("index.html", "utf8");
const css = readFileSync("styles.css", "utf8");
html = html
  .replace(/\s*<link rel="manifest"[^>]*>/, "")
  .replace('<html lang="am">', '<html lang="am" data-single-file="true">')
  .replace(/<link rel="stylesheet"[^>]*>/, "<style>" + css + "</style>")
  .replace('<script type="module" src="./app.js"></script>', () => "<script>" + js + "</script>");
if (html.includes('<script type="module" src="./app.js"></script>')) {
  throw new Error("Standalone build left the original module script in place.");
}
const scriptCount = (html.match(/<script\\b/gi) || []).length;
if (scriptCount !== 1) {
  throw new Error("Standalone build must contain exactly one inline script; found " + scriptCount + ".");
}
mkdirSync("dist-webapp", { recursive: true });
writeFileSync("dist-webapp/studio.html", html);
console.log("dist-webapp/studio.html", (html.length / 1048576).toFixed(2), "MB");
