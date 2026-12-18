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
test("AI Movie Creator is wired into navigation, app and offline shell",()=>{
 const movie=readFileSync(new URL("../movie-studio.js",import.meta.url),"utf8");
 const worker=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8");
 assert.ok(html.includes('data-view="movie"'));
 assert.ok(app.includes("renderMovieStudio(language,project)"));
 assert.ok(app.includes("bindMovieStudio("));
 assert.ok(movie.includes("movieGenerate"));
 assert.ok(worker.includes("./movie-studio.js"));
 assert.ok(build.includes('"movie-studio.js"'));
 const media=readFileSync(new URL("../cloud-media-lab.js",import.meta.url),"utf8");
 assert.ok(media.includes("project.pendingMediaPrompt"));
 assert.ok(media.includes("project.pendingMediaPrompt = \"\";"));
 assert.ok(app.includes("renderCloudMediaLab(language,project)"));
 const audio=readFileSync(new URL("../audio-studio.js",import.meta.url),"utf8");
 assert.ok(movie.includes('id="movieAdvancedTools"'));
 assert.ok(movie.includes('id="movieOpenAudio"'));
 assert.ok(movie.includes('onNavigate("sound")'));
 assert.ok(!movie.includes("renderAudioStudio(language, project)"));
 assert.ok(!movie.includes("bindAudioStudio(root"));
 assert.ok(audio.includes("OmniVoice — Amharic specialist"));
 assert.ok(audio.includes("MOSS-SoundEffect-v2.0"));
 assert.ok(worker.includes("./audio-studio.js"));
 assert.ok(build.includes('"audio-studio.js"'));
});
test("no third-party font stylesheet is required at runtime",()=>{
 assert.doesNotMatch(css,/@import\s+url\(['"]https?:/i);
});
test("PWA icon asset exists and is declared in manifest",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../manifest.json",import.meta.url),"utf8"));
 assert.ok(manifest.icons.length>0);assert.ok(existsSync(new URL("../assets/app-icon.svg",import.meta.url)));
});

test("Final Video Editor is wired into navigation, offline shell and production bundle",()=>{
 const video=readFileSync(new URL("../video-editor.js",import.meta.url),"utf8");
 const worker=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8");
 const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));
 assert.ok(html.includes('data-view="editor"'));assert.ok(app.includes("renderVideoEditor(language,project)"));
 assert.ok(app.includes("bindVideoEditor("));assert.ok(worker.includes("./video-editor.js"));
 assert.ok(build.includes('"video-editor.js"'));assert.ok(pkg.scripts.check.includes("video-editor.js"));
 assert.ok(video.includes("chooseSupportedVideoCodec"));assert.ok(video.includes("Combinator"));assert.ok(video.includes("editor.videoCodec"));assert.ok(video.includes("combo.output"));
 assert.ok(video.includes("Split at playhead"));assert.ok(video.includes("mediaAssets"));
});

test("canonical Wrangler configs preserve production Static Assets and safe hold paths",()=>{
 const current=JSON.parse(readFileSync(new URL("../wrangler.jsonc",import.meta.url),"utf8"));
 const hold=JSON.parse(readFileSync(new URL("../wrangler.hold.jsonc",import.meta.url),"utf8"));
 const worker=readFileSync(new URL("../src/worker.js",import.meta.url),"utf8");
 const holdWorker=readFileSync(new URL("../src/hold-worker.js",import.meta.url),"utf8");
 const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));
 assert.equal(current.name,"antenehe-ai-studio");
 assert.equal(current.main,"./src/worker.js");
 assert.deepEqual(current.previews,{});
 assert.equal(current.vars,undefined);
 assert.equal(current.assets.directory,"./dist");
 assert.equal(current.assets.binding,"ASSETS");
 assert.deepEqual(current.assets.run_worker_first,["/api/*"]);
 assert.ok(worker.includes("env.ASSETS.fetch(request)"));
 assert.ok(worker.includes('url.pathname.startsWith("/api/")'));
 assert.equal(hold.main,"./src/hold-worker.js");
 assert.ok(holdWorker.includes('url.pathname.startsWith("/api/")'));
 assert.equal(pkg.devDependencies.wrangler,"4.173.1");
});


test("Kaggle panel is available in Settings and Media Lab, and the app is branded as an Amharic movie studio", () => {
 const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
 const shell = readFileSync(new URL("../index.html", import.meta.url), "utf8");
 assert.ok(source.includes('view==="settings"'));
 assert.ok(source.includes('<details class="cloud-advanced-kaggle">'));
 assert.ok(!source.includes('view==="settings"||view==="media"'));
 assert.ok(shell.includes("Professional AI Amharic Movie Making Studio"));
});


test("sample film loader is bundled and cached for offline studio startup",()=>{
 const sample=readFileSync(new URL("../sample-film.js",import.meta.url),"utf8");
 const worker=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8");
 assert.ok(sample.includes("createSampleFilmProject"));
 assert.ok(worker.includes("./sample-film.js"));
 assert.ok(build.includes('"sample-film.js"'));
});

test("loading sample into an existing project requires an in-page confirmation",()=>{
 assert.ok(app.includes('role="alertdialog"'));
 assert.ok(app.includes('data-action="confirm-load-sample"'));
 assert.ok(app.includes('data-action="cancel-load-sample"'));
 assert.ok(app.includes('if(isProjectEmpty(project))loadSampleFilm();'));
 assert.ok(app.includes('else{pendingSampleLoad=true;render();'));
});

test("sample confirmation can be dismissed with Escape and shows the backup warning",()=>{
 assert.ok(app.includes("Escape")&&app.includes("pendingSampleLoad"));
 assert.ok(app.includes("Download a JSON backup first."));
 assert.ok(app.includes("JSON Backup"));
 assert.ok(app.includes('data-action="confirm-load-sample"'));
 assert.ok(css.includes(".sample-confirm .form-actions .button{min-height:44px"));
});

test("Android quick dock routes to core sections and opens the full navigation",()=>{
 const shell=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 assert.ok(shell.includes('id="mobileDock"'));
 for(const id of ["overview","movie","media","editor"])assert.ok(shell.includes('data-mobile-go="'+id+'"'));
 assert.ok(shell.includes('data-en="Film"'));
 assert.ok(shell.includes('data-en="AI Video"'));
 assert.ok(shell.includes("data-mobile-more"));
 assert.ok(app.includes('document.querySelectorAll("[data-mobile-go]")'));
 assert.ok(app.includes("data-mobile-more"));
 assert.ok(css.includes(".mobile-dock"));
 assert.ok(css.includes("env(safe-area-inset-bottom)"));
 assert.ok(css.includes("@media(prefers-color-scheme:light)"));
});


test("Cross-device PWA icons include Android sizes, maskable support and iOS touch icon",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../manifest.json",import.meta.url),"utf8"));
 const icons=manifest.icons;
 assert.ok(icons.some(icon=>icon.src==="./assets/app-icon-192.png"&&icon.sizes==="192x192"&&icon.type==="image/png"));
 assert.ok(icons.some(icon=>icon.src==="./assets/app-icon-512.png"&&icon.sizes==="512x512"&&icon.purpose==="maskable"));
 assert.ok(existsSync(new URL("../assets/app-icon-192.png",import.meta.url)));
 assert.ok(existsSync(new URL("../assets/app-icon-512.png",import.meta.url)));
 assert.ok(existsSync(new URL("../assets/apple-touch-icon.png",import.meta.url)));
 assert.ok(html.includes('rel="apple-touch-icon"'));
 const worker=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 for(const icon of ["app-icon-192.png","app-icon-512.png","apple-touch-icon.png"])assert.ok(worker.includes(icon));
});

test("responsive UX supports phone, tablet, desktop, light/dark and reduced motion",()=>{
 for(const breakpoint of ["max-width:1120px","max-width:780px","max-width:420px","max-width:360px"])assert.ok(css.includes(breakpoint));
 assert.ok(css.includes("@media(min-width:781px)"));
 assert.ok(css.includes("@media(prefers-color-scheme:light)"));
 assert.ok(css.includes("@media(prefers-reduced-motion:reduce)"));
 assert.ok(css.includes("min-height:44px"));
 assert.ok(css.includes("env(safe-area-inset-bottom)"));
 assert.ok(css.includes(".sidebar-backdrop[hidden]"));
 assert.ok(html.includes('media="(prefers-color-scheme: dark)"'));
 assert.ok(html.includes('media="(prefers-color-scheme: light)"'));
});

test("mobile navigation has keyboard dismissal and accessible expanded state",()=>{
 assert.ok(html.includes('aria-controls="sidebar"'));
 assert.ok(html.includes('aria-expanded="false"'));
 assert.ok(app.includes('button?.setAttribute("aria-expanded",String(open))'));
 assert.ok(app.includes('if(event.key!=="Escape")return;'));
 assert.ok(app.includes('$("#sidebarBackdrop").onclick=()=>setNavOpen(false)'));
});


test("simple home routes users through create, generate and export in three clear steps", () => {
 assert.ok(app.includes('data-go="movie"'));
 assert.ok(app.includes('data-go="media"'));
 assert.ok(app.includes('data-go="editor"'));
 assert.ok(app.includes('class="simple-steps"'));
 assert.ok(app.includes("Create your film"));
 assert.ok(app.includes("Generate AI video"));
 assert.ok(app.includes("Edit and download"));
 assert.ok(app.includes("More tools and project settings"));
});


test("public Studio branding avoids free-tier messaging and provider implementation labels",()=>{
 const shell=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 const movie=readFileSync(new URL("../movie-studio.js",import.meta.url),"utf8");
 const media=readFileSync(new URL("../cloud-media-lab.js",import.meta.url),"utf8");
 const audio=readFileSync(new URL("../audio-studio.js",import.meta.url),"utf8");
 const publicCopy=[shell,app,movie,media,audio].join("\\n");
 assert.doesNotMatch(publicCopy,/FREE-FIRST|Free quota varies|free daily|free guest|ነፃ መለያ/i);
 assert.match(app,/AMHARIC FIRST · SIMPLE WORKFLOW/);
 assert.match(movie,/AI WRITING ENGINE/);
 assert.match(audio,/CLOUD AUDIO ENGINE/);
});


test("home page department totals match the 14 registered production departments", () => {
 const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
 assert.equal(DEPARTMENTS.length, 14);
 assert.match(app, /DEPARTMENTS\.map\(d=>/);
 assert.match(app, /More tools and project settings/);
 assert.match(app, /DEPARTMENTS\.reduce\(\(n,d\)/);
 assert.match(app, /<details class="advanced-tools">/);
 assert.doesNotMatch(app, /15 PRODUCTION DEPARTMENTS|Connect 15 studio departments/);
});


test("optional ComfyUI templates remain source-only and are excluded from the cloud PWA",()=>{
 const build=readFileSync(new URL("../scripts/build.mjs",import.meta.url),"utf8");
 const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 const media=readFileSync(new URL("../cloud-media-lab.js",import.meta.url),"utf8");
 assert.ok(existsSync(new URL("../workflows/z-image-turbo-api.json",import.meta.url)));
 assert.ok(existsSync(new URL("../workflows/wan2.2-ti2v-5b-api.json",import.meta.url)));
 assert.doesNotMatch(build, /["']workflows["']/);
 assert.equal(sw.includes("/workflows/"), false);
 assert.match(media,/ux\/smart-simple-studio-v0-14-0\/workflows/);
 assert.ok(media.includes("ux/smart-simple-studio-v0-14-0/workflows"));
 assert.equal(media.includes("feature/platinum-film-studio-v1/workflows"), false);
});

test("movie studio labels active providers accurately and no longer directs users to old Access preview", () => {
 const movie=readFileSync(new URL("../movie-studio.js",import.meta.url),"utf8");
 assert.match(movie,/AI Media Lab · FLUX \/ WaveForcing \/ LTX-2\.5/);
 assert.match(movie,/Supabase AI writing service or network connection is unavailable/);
 assert.doesNotMatch(movie,/Private preview and its access policy|Private preview እና Access/);
});
