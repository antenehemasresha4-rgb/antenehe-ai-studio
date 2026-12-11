import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {DEPARTMENTS} from "../core.js";
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
test("studio shell loads the app module, stylesheet and install manifest",()=>{
 assert.match(html,/\.\/app\.js/);assert.match(html,/\.\/styles\.css/);assert.match(html,/\.\/manifest\.json/);
});
test("every department is present in the navigation",()=>{
 for(const d of DEPARTMENTS)assert.match(html,new RegExp('data-view="'+d.id+'"'),"missing "+d.id);
});
test("AI Director has a visible navigation entry and task output control",()=>{
 assert.match(html,/data-view="director"/);assert.match(app,/function buildDirector\(/);assert.match(app,/buildDirectorPrompt\(/);
});
test("AI Movie Creator is wired into navigation, app and offline shell",()=>{\n const movie=readFileSync(new URL("../movie-studio.js",import.meta.url),"utf8");\n const worker=readFileSync(new URL("../sw.js",import.meta.url),"utf8");\n const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8");\n assert.match(html,/data-view="movie"/);assert.match(app,/renderMovieStudio\(language,project\)/);assert.match(app,/bindMovieStudio\(/);\n assert.match(movie,/movieGenerate/);assert.match(worker,/movie-studio\\.js/);assert.match(build,/movie-studio\\.js/);\n});\ntest("no third-party font stylesheet is required at runtime",()=>{
 assert.doesNotMatch(css,/@import\s+url\(['"]https?:/i);
});
test("PWA icon asset exists and is declared in manifest",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../manifest.json",import.meta.url),"utf8"));
 assert.ok(manifest.icons.length>0);assert.ok(existsSync(new URL("../assets/app-icon.svg",import.meta.url)));
});
