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
    builder.onLoad({ filter: /studio-auth\.js$/ }, args => ({
      // Authentication is online-only in the standalone offline HTML artifact.
      // The hosted modular application retains the live Supabase SDK import.
      contents: readFileSync(args.path, "utf8")
        .replace('const module = await import("https://esm.sh/@supabase/supabase-js@2.120.0");',
          'throw new Error("Supabase sign-in is unavailable in the offline single-file edition.");'),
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
let html = readFileSync("index.html", "utf8");
const css = readFileSync("styles.css", "utf8");
html = html
  .replace(/\s*<link rel="manifest"[^>]*>/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, "<style>" + css + "</style>")
  .replace('<script type="module" src="./app.js"></script>', "<script>" + js + "</script>");
mkdirSync("dist-webapp", { recursive: true });
writeFileSync("dist-webapp/studio.html", html);
console.log("dist-webapp/studio.html", (html.length / 1048576).toFixed(2), "MB");
