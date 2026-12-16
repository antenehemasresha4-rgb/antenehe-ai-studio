> **Deployment note:** This is the current public-hosting guide. For the legacy private-preview setup, see [CLOUDFLARE-PREVIEW.md](CLOUDFLARE-PREVIEW.md).

# Antenehe AI STUDIO — Professional AI Amharic Movie Making Studio

**Amharic-first · Cross-device · Installable PWA · Open-source models**

A responsive browser-based production management workspace for Ethiopian filmmakers. The interface adapts to phones, tablets, laptops and desktop screens, with Amharic and English UI, keyboard-accessible navigation, light/dark system themes and an installable PWA shell. It connects a film's development path from story and screenplay through camera planning, production, sound, post-production, localization, quality review, campaign planning and ETB budgeting.

## Product architecture

The Command Center plus 14 production departments form the 15-department workspace. Post-production includes a separate Final Video Editor tool. The new AI Movie Creator sends Amharic-first writing tasks (concept, three-act outline, scenes, screenplay, characters, storyboard and art-direction prompts) to the public Hugging Face `huggingface-projects/gemma-4-e4b-it` Gradio Space through the Supabase `studio-generate` Edge Function. AI drafts are stored in the local project and can be appended to the screenplay. A generated visual-direction prompt can be handed off directly to AI Media Lab, where FLUX creates the still image and LTX-2.5 is the hosted video engine. Wan2.2 is retained only as a local/Kaggle model candidate, not as a hosted fallback. Audio Studio adds Amharic voice-over with OmniVoice and ambience/Foley sound effects with MOSS-SoundEffect. The separate AI Film Director still compiles specialist prompts; it is not a text inference engine.

1. Command Center — project progress, readiness and department overview.
2. AI Writers' Room — story beats, stakes, turning points and dramatic structure.
3. Screenplay — Amharic screenplay editor and Fountain export.
4. Character Bible — role, appearance, wardrobe, voice and character arc.
5. Storyboard & Previs — visual frame briefs and storyboard prompt records.
6. Cinematography — linked shots, lens, angle, camera movement, lighting and color.
7. Locations & Set Design — location scouting, permissions, props and art direction.
8. Production Manager — scene breakdown, cast, call tasks, schedule and logistics.
9. Sound Department — dialogue, ambience, Foley, music cues and recording notes.
10. Post-production — edit decisions, delivery checklist and the browser-based Final Video Editor.
11. VFX & Motion Graphics — cleanup, compositing, tracking, plates and review.
12. Localization & Subtitles — subtitle records and SRT/VTT export.
13. Film Quality Control — manually evidenced 100-point internal rubric.
14. Marketing & Distribution — poster/trailer briefs, campaigns, festivals and release assets.
15. Budget & Finance — planned vs actual cost tracking in Ethiopian Birr (ETB).

## Data, privacy and compatibility

- IndexedDB project storage with localStorage fallback.
- Imports the previous Antenehe Studio project JSON schema and migrates character, shot, sound and subtitle records.
- JSON backup/restore; Fountain, shot CSV, SRT and VTT exports.
- Ethiopic Unicode preserved as text; interface supports Amharic and English.
- Local file preview creates browser object URLs only. Selected media is not uploaded.
- Supabase email/password accounts manage sign-in, member/owner roles and daily AI usage counters. Film projects and source media remain local in IndexedDB/localStorage; account registration does not upload project files. Owner status is never self-selected in the browser: it must be granted server-side after the owner's Supabase account exists and its email is confirmed. Public visitors retain local editing, prompt-building, project planning and backup/restore tools without signing in. Guests also receive one server-metered AI attempt per feature/day using a keyed IP digest. Verified registered members receive higher per-feature daily limits. AI Movie Creator routes text requests through the `studio-generate` Supabase Edge Function; guest and member quotas are enforced there. Image/Video/Voice/SFX requests reserve daily app quotas through Supabase before calling public Hugging Face Spaces from the browser. These quotas limit use through the Studio UI, not direct access to those public Spaces; Hugging Face providers retain their own queues, limits and availability. Hugging Face ZeroGPU free accounts currently receive 5 minutes of GPU time per 24-hour reset window. The Studio does not promise unlimited free inference. Any optional Hugging Face token for browser-based media tools stays in page memory only. The optional text-model `HF_TOKEN` is stored only as a Supabase Edge Function secret.
- Service worker caches the app shell for offline access after the first successful visit.

## Free/open-source tools and models

The app links out to tools; the tools are not bundled into the static site.

| Tool/model | License / status | Intended role |
|---|---|---|
| [Gemma 4 E2B Mobile QAT](https://huggingface.co/google/gemma-4-E2B-it-qat-mobile-transformers) | Apache 2.0; 2.34 GB open weights | Local LLM candidate. The mobile QAT format is not verified as directly executable in this browser app. |
| [OmniVoice Amharic Specialist](https://huggingface.co/Lab-et/omnivoice-amharic) | Apache-2.0 | Integrated Amharic voice-over model via the EPFL LIGHT Lab Space; pronunciation still needs human review. |
| [MOSS-SoundEffect v2.0](https://huggingface.co/OpenMOSS-Team/MOSS-SoundEffect-v2.0) | Apache-2.0 | Integrated text-to-audio ambience and Foley generation (1–30 seconds). |
| [FLUX.1 Schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) | Apache-2.0 model weights | Hosted text-to-image through an inspected public ZeroGPU Space. |
| [LTX-2.5](https://huggingface.co/Lightricks/LTX-2.5-Diffusers) | LTX-2.x Community License (not Apache) | High-quality 22B two-stage video generation, native 24 FPS and synchronized audio through the official public Space. Commercial-use obligations apply by entity revenue; review the linked license before production use. |
| [Wan2.2 TI2V-5B](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B) | Apache-2.0 model weights | Local/Kaggle candidate only. The previously configured public Wan Space endpoint is not present on Hugging Face and is no longer offered as a working Studio fallback. |
| [Wan2.1 T2V 1.3B](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B) | Apache 2.0 open weights | Local video generation candidate. The model card reports 8.19 GB VRAM for the 1.3B model; not a cloud-free or phone-ready service. |
| [Ollama](https://github.com/ollama/ollama) | MIT | Local model runtime on a compatible computer. |
| [ComfyUI](https://github.com/comfyanonymous/ComfyUI) | GPL-3.0 | Node-based image/video generation workflows on local hardware. Model licenses vary. |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) | Mainly LGPL-2.1+; optional GPL components | Local media inspection, conversion and processing. |
| [Kdenlive](https://github.com/KDE/kdenlive) | GPL-3.0 | Full desktop non-linear video editing. |
| [Blender](https://github.com/blender/blender) | GPL-3.0 | 3D, VFX and compositing. |
| [Whisper.cpp](https://github.com/ggml-org/whisper.cpp) | MIT | Local speech-to-text; verify Amharic transcription quality before using for final subtitles. |
| [Audacity](https://github.com/audacity/audacity) | GPL-3.0 | Dialogue and sound editing. |
| [GIMP](https://github.com/GNOME/gimp) | GPL-3.0+ | Poster and image preparation. |
| [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit) | GPL-3.0 | Subtitle timing and review. |

**Free tool does not mean free hosted compute.** The model weights may be free to download while inference still requires suitable hardware, electricity, storage and time. Hugging Face Spaces/ZeroGPU, hosted inference and community demos can have queues, quotas, sleeping states or changing availability. They are not represented as unlimited production services here.

AI Movie Creator sends Amharic-first writing tasks to the official public `huggingface-projects/gemma-4-e4b-it` Space through its Gradio `/chat` queue API and the Supabase `studio-generate` Edge Function. Only the selected task, project context and creative direction are sent—not the full local project database. The Edge Function validates the Supabase session server-side, checks email verification, reserves the server-metered quota, applies bounded task-specific token budgets and restores the quota when upstream generation fails. An optional `HF_TOKEN` is stored only as a Supabase Edge Function secret; it is never delivered to the browser. The provider endpoint and schema are CI-tested without spending GPU inference quota.

The AI Media Lab and Audio Studio offer phone-first cloud generation through inspected public Hugging Face Gradio Spaces: FLUX.1 Schnell for text-to-image, LTX-2.5 as the default high-quality text/image-to-video engine (two-stage latent upscaling, native 24 FPS and synchronized audio), Wan2.2 is not exposed as a hosted fallback because the previously configured Space cannot be resolved on Hugging Face. It remains a local/Kaggle candidate only. The browser uses the official @gradio/client JavaScript client. A user may enter a Hugging Face read token; it remains in page memory only and is never stored in localStorage, sessionStorage, IndexedDB or source control. Without a token, anonymous access may work with stricter shared limits. Uploaded source images are sent to the selected third-party Space for processing. Audio Studio connects to the public EPFL LIGHT Lab TTS Space using the OmniVoice Amharic specialist (Lab-et fine-tune via EPFL LIGHT Lab) and to MOSS-SoundEffect v2.0 for SFX. Reference voice uploads are optional for voice cloning and must be owned by the user or used with permission. These audio requests run directly from the browser to the selected public Space. Provider CORS, quota and queue limits still apply. The original local ComfyUI workflow JSON and Python bridge remain as source-only optional PC/GPU assets; they are excluded from the cloud PWA bundle and offline cache.

## Android browser and online deployment

- Antenehe AI STUDIO is an installable Progressive Web App (PWA). It is served over HTTPS and has a web app manifest, Android launcher icons, Apple touch icon and an app-scoped standalone display mode.
- On Android Chrome, open the live Studio, go to **Command Center → Install Antenehe AI STUDIO**, then tap **Install app** when the browser makes the native prompt available. If the native prompt is not shown, open Chrome's **⋮** menu and choose **Install app** or **Add to Home screen**.
- On iPhone/iPad, open the Studio in Safari, tap **Share → Add to Home Screen**, enable **Open as Web App**, then tap **Add**.
- On desktop Chrome/Edge, use the Install icon in the address bar or the browser menu's install action.
- The installed PWA opens in its own app window. It is not an Android APK and does not require a Play Store listing; installation is handled by the browser and operating system.
- The Service Worker precaches the app shell, first-party JavaScript modules, manifest and launch icons. After the first successful online load, the shell and local IndexedDB project can reopen offline. AI generation, Supabase account features, remote model inference and first-time remote SDK downloads still require internet.
- Project and media data remain in this browser's IndexedDB/localStorage. Installing the PWA does not create a cloud backup or move data to another phone. Export a JSON Backup before clearing browser data, uninstalling or changing devices.
- LTX-2.5 uses the LTX-2.x Community License, not Apache-2.0. The model creator states commercial use is available without a separate paid agreement for entities below US$10M annual revenue; entities at or above that threshold need a commercial agreement. The app requires users to acknowledge the license and links the full agreement.
- LTX-2.5 requires a Hugging Face read-only token for its high-quality path; the token is kept in page memory only. Its `xlarge` GPU allocation consumes 2× quota. A Free Hugging Face account includes 5 minutes of daily ZeroGPU quota; an unauthenticated visitor gets 2 minutes, which is often insufficient for the default 2-second high-quality clip. Start with 2 seconds. Do not add pre-paid credits if you want to avoid provider charges. Prompt enhancement is enabled by default and runs on a separate helper Space before video inference; it may add queue latency and falls back to the original prompt if unavailable.
- Cloudflare Workers is the only public release host for this project. Legacy Netlify files, if present in the repository history, are not part of the active build or deployment pipeline.
- Public access is provided by the Cloudflare `workers.dev` endpoint. The deployed Worker serves an allowlisted, immutable GitHub commit and caches version-pinned assets at the edge. A direct Cloudflare Static Assets upload remains a future hosting optimization.
- The browser can generate without a local PC/GPU when the selected Hugging Face Space is running and the account has quota. Hugging Face Spaces/ZeroGPU availability and limits may change; hosted inference is not represented as unlimited.
- The token field is memory-only and cleared when the page is reloaded or the user taps Clear token. Use a read-only Hugging Face token, never a write token.
- The app does not upload the complete studio database to Hugging Face. Each feature sends only its necessary context: the selected film-writing context to Gemma, prompt + source image to Media Lab, and narration text/reference audio or SFX prompt to Audio Studio.

## Current technical limits

- AI Movie Creator uses the Supabase `studio-generate` Edge Function for authenticated text generation and server-side quota enforcement. Its official Gemma 4 Gradio `/chat` endpoint is verified by CI at the API-contract level; actual GPU inference remains subject to the Space's ZeroGPU queue and daily quota. Audio Studio sends Amharic voice-over text to an OmniVoice Amharic specialist and ambience/Foley prompts to MOSS-SoundEffect v2.0. Both audio Space workflows were source-inspected and are currently reported as RUNNING/ZeroGPU, but live end-to-end Android generation and pronunciation/audio quality are not yet accepted. The remote model can queue, sleep or time out; Amharic spelling, cultural accuracy and dialogue quality require human review. The Space was inspected in source but not yet proven end-to-end through the user's protected Cloudflare deployment. AI Media Lab uses FLUX.1 Schnell for text-to-image, LTX-2.5 for high-quality text/image-to-video, and does not expose an unverified Wan fallback. Provider contracts are checked in CI; actual generation and output quality still require real device acceptance testing.
- Video/image model quality and hardware compatibility have not been tested on the user's devices.
- The QC score is an internal review rubric, not an official Ethiopian film classification, award score or guarantee of festival selection.
- Final Video Editor is a lightweight browser NLE powered by WebAV 1.2.8 (MIT), with timeline trims, split/reorder, audio, Amharic title/subtitles and H.264/AAC MP4 export where WebCodecs are supported. It is not a full desktop NLE: advanced colour grading, multicam, keyframed effects and professional VFX are not included.
- Amharic TTS can mispronounce names, punctuation and local expressions. Have an Amharic speaker review pronunciation, dialect and performance before release. Sound effects may not be musically or culturally accurate; review each asset manually.

## Local development and tests

Requires Node.js 22+.

```bash
npm test
npm run check
npm run build
python3 -m http.server 8000
```

Open http://localhost:8000. ES modules and service workers require localhost or HTTPS.

Tests cover the department registry, project migration, Ethiopic Unicode, relational scene/shot validation, Fountain/CSV/SRT/VTT exports, ETB totals, manual QC scoring, readiness, Director prompts and filename handling. Browser/device rendering and model generation require separate human acceptance tests.

## Deployment status

**Cloudflare Worker deployed; latest feature-branch GitHub CI passed.** GitHub Actions run 768 passed 163 automated tests, JavaScript syntax checks, production bundle build, responsive Android/tablet/desktop browser QA, public provider API-contract checks, Kaggle notebook validation, PWA asset checks and Cloudflare Worker dry-runs. Browser QA reported zero console errors and zero page errors. Provider checks verify Space schemas/connectivity without submitting GPU inference; a real generated MP4 and Amharic audio acceptance test are still outstanding.

- Current development branch: `feature/15-minute-amharic-film-workflow`. PR #10 remains Draft and unmerged; production source and user traffic are not merged into `main`.
- Public URL: https://antenehe-ai-studio.antenehemasresha4.workers.dev/ . Cloudflare Worker version 24 is active at 100% traffic and the `workers.dev` hostname is enabled.
- The current Worker proxies an explicit asset allowlist from immutable GitHub commit `fe370e728fe002fb94d81f7c35d642089863616e`, uses revision-scoped edge-cache keys and has an origin-failure cache fallback. This is the live low-cost hosting path; it still depends on GitHub raw-content origin for cache misses. A native Cloudflare Static Assets upload is a follow-up optimization.
- The GitHub Actions workflow now reserves automatic production deployment for pushes to `main`; it uses `wrangler.proxy.jsonc` and pins the app source to the exact commit being deployed. Automatic deployment remains inactive until a least-privilege `CLOUDFLARE_API_TOKEN` is saved as a GitHub Actions repository secret. Never commit or paste that token into chat.
- The repository is PUBLIC. A public site deployment does not hide source code.

## License

The Antenehe AI STUDIO application code is MIT licensed. Third-party models, datasets, tools and generated voices retain their own licenses and attribution requirements; review the upstream license before commercial use.



## Final Video Editor — current development branch

- Built into Post-production as a separate Final Video Editor view.
- Uses [WebAV 1.2.8](https://github.com/WebAV-Tech/WebAV), MIT-licensed and based on browser WebCodecs. Its pinned modules load from esm.sh on first use; internet access is needed to load the SDK.
- Imports local video, image and audio files and stores source media in a dedicated IndexedDB object store. Importing media into a project stores it locally. When a user explicitly starts cloud generation, only the selected source media and prompt are sent to the chosen Hugging Face Space for processing.
- Supports timeline start, source IN, duration, volume, reorder and split-at-playhead; add Amharic title/subtitle overlays; preview and export MP4.
- AI Media Lab now offers an **Add scene to Final Video Editor** action after video generation. It fetches the provider output, validates browser-readable MP4 metadata, stores the clip in the project's local IndexedDB media store, and appends it to the editor timeline. If provider CORS blocks direct import, download the MP4 and use the editor's Add media picker.
- H.264/AAC export requires the Android browser/device codecs to pass the live capability check. Output is streamed to OPFS where available; a bounded in-memory fallback is used otherwise.
- Project JSON backup contains edit metadata, not source media bytes. Keep a separate copy of original footage/audio/images.
- A 5–15 second test export is required before longer renders. Phone heat, RAM, storage and encoder capacity limit feature-length rendering; long exports are not guaranteed on mobile.
- Advanced colour grading, multicam, keyframe automation, proxies and professional VFX remain outside this lightweight browser editor.


## Feature-film runtime planner — 15-minute minimum target

The Kaggle bridge now exports `render-plan.json` and `render-plan.csv`. At the default 5 seconds per generated shot, a 15-minute target requires 180 distinct English visual-generation prompts. The Studio reports the number of valid prompts, covered runtime and missing shots; duplicate prompts are not counted. The notebook keeps a two-shot validation mode by default. Full-film mode (`MAX_SHOTS = 0`) refuses to start unless the exported plan has enough distinct English prompts, checkpoints successful clips, and refuses to package a partial render as a completed feature film. Free Kaggle GPU quota may be insufficient for a full render in one session; increase the runtime budget only after checking the live quota and continue from checkpoints. The current five-scene sample film is a development sample, not a 15-minute production-ready script.

## Kaggle Cinema Production — v0.12.1

The main Kaggle workflow moves video generation off the Android phone and into the user's own Kaggle Notebook session. The current primary engine is **LTX-Video 2B 0.9.8 Distilled**. The older Wan2.1 notebook is retained only as a separate legacy experiment; it is not an automatic or verified fallback.

- Main notebook: [`kaggle/antenehe_cinema_production.ipynb`](https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/blob/feature/15-minute-amharic-film-workflow/kaggle/antenehe_cinema_production.ipynb).
- Studio bridge: `kaggle-bridge.js` exports project JSON, screenplay, storyboard prompts, character/location bibles, voice lines, shots and subtitles into a versioned ZIP.
- Model: [Lightricks/LTX-Video 2B 0.9.8 Distilled](https://huggingface.co/Lightricks/LTX-Video), 768×512, 24 FPS, optional image conditioning and the official spatial upscaler.
- Reference images are not copied from browser IndexedDB. Attach them separately as a private Kaggle Dataset; accepted names include `<scene_id>.png` and `<scene_id>_frame_01.png`.
- First run is capped at two shots and 45 minutes. The notebook checkpoints validated clips, so a session can resume without regenerating successful shots. Increase `MAX_SHOTS` and `RUN_BUDGET_MINUTES` only after reviewing the first clips.
- LTX-Video's PixArt T5 text encoder is large (~19 GB). The notebook checks for at least 32 GiB of free ephemeral model-cache space before downloading weights and keeps model cache outside Kaggle's 20 GB auto-saved working disk. It uses dependency pins aligned with the official LTX-Video v0.9.x package requirements.
- The notebook rejects storyboard shots without a usable English visual generation prompt instead of silently creating generic footage; Amharic screenplay and dialogue remain preserved in the project package.
- The notebook emits a silent MP4 master, individual scene clips, UTF-8 subtitles and a result manifest. Use Studio Audio Studio for Amharic dialogue/voice-over and the Final Video Editor for sound mixing, titles and editing.
- The LTX-Video 2B 0.9.8 weights are governed by the [LTX-Video Open Weights License 0.X](https://huggingface.co/Lightricks/LTX-Video/blob/main/LTX-Video-Open-Weights-License-0.X.txt), not Apache-2.0. The notebook requires explicit license acceptance. Entities with annual revenue of at least US$10M need a separate commercial-use agreement.
- A published Kaggle 2×T4 benchmark measured the LTX 2B 0.9.8 distilled path at 768×512 and 121 frames in 131.4 seconds cold, then 90.1 seconds per clip warm at eight steps. A separate four-step, 49-frame fast profile measured 27.4 seconds per warm clip. This notebook retains the official two-stage eight-step quality profile rather than the faster four-step profile; results vary by account and runtime. [Benchmark report](https://github.com/instax-dutta/T4-Bench/blob/main/benchmarks/video-generation/docs/BENCHMARK-RESULTS.md).
- The user's quota panel currently showed 30 available GPU hours. Kaggle's public guide describes up to 30 GPU hours per week, with floating quota depending on demand; always follow the live balance in the account. The notebook does not use Kaggle AI Benchmark dollar balances. [Kaggle GPU quota guide](https://www.kaggle.com/docs/efficient-gpu-usage).

The repository validates notebook JSON and compiles every Python code cell in CI. GitHub CI does not run the notebook on the user's Kaggle account; the first two-shot notebook run is the actual hardware acceptance test.


## Original Amharic sample film

The Command Center offers an original sample project titled **የተመለሰው ቁልፍ**. It includes five scenes, three fictional characters with locked wardrobe and voice notes, eight storyboard frames with English image-generation prompts, eight camera shots, dialogue and ambience cues, Amharic SRT subtitles, fictional locations, production tasks and a sample ETB 20,200 planning budget. It is validated against project schema v5 and deliberately leaves human quality-control evidence unchecked.

On an empty project, the Command Center displays the sample offer. On a project containing user data, choosing **Load sample film** opens an in-page replacement confirmation; Cancel or Escape leaves the current project unchanged. Export a JSON Backup before intentionally replacing a project.

The Kaggle Project ZIP now includes `film-bible.json`, `character-bible.csv` and `location-bible.csv` alongside storyboard prompts, voice lines, shots and subtitles. The old Media Lab notebook redirects to the main Cinema Production notebook.


## Supabase integration branch — public access and quotas

See [SUPABASE-AUTH-SETUP.md](SUPABASE-AUTH-SETUP.md) for Auth dashboard settings, owner sign-up, and release steps. Public guest limits through the Studio are one attempt per feature/day. Registered member limits through the Studio are Text 5 successful responses/day, Image 2 attempts/day, Video 1 attempt/day, Voice 3 attempts/day, and Sound FX 3 attempts/day. Owner bypasses application-level quotas; provider limits are not bypassed. The public Hugging Face Spaces used by browser media tools remain independently accessible outside the app. The `feature/15-minute-amharic-film-workflow` branch contains the Account dialog and server-mediated text generation; this feature branch does not change production until reviewed, merged and deployed.
