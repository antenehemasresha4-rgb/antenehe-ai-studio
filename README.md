# Antenehe AI STUDIO — Professional AI Amharic Movie Making Studio

**Amharic-first · Cross-device · Free-first · Open-source models**

A responsive browser-based production management workspace for Ethiopian filmmakers. The interface adapts to phones, tablets, laptops and desktop screens, with Amharic and English UI, keyboard-accessible navigation, light/dark system themes and an installable PWA shell. It connects a film's development path from story and screenplay through camera planning, production, sound, post-production, localization, quality review, campaign planning and ETB budgeting.

## Product architecture

The Command Center plus 14 production departments form the 15-department workspace. Post-production includes a separate Final Video Editor tool. The new AI Movie Creator sends Amharic-first writing tasks (concept, three-act outline, scenes, screenplay, characters, storyboard and art-direction prompts) to a community-hosted Gemma 4 E4B Hugging Face Space through a same-origin Netlify Function. AI drafts are stored in the local project and can be appended to the screenplay. A generated visual-direction prompt can be handed off directly to AI Media Lab, where FLUX creates still images and LTX-Video 0.9.8 animates a selected still into a short clip. Audio Studio adds Amharic voice-over with OmniVoice and ambience/Foley sound effects with MOSS-SoundEffect. The separate AI Film Director still compiles specialist prompts; it is not a text inference engine.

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
- No in-app user account or cloud project database is used. The current Netlify site is protected by team SSO. For AI Movie Creator, an optional read-only Hugging Face token may be stored as the Netlify Function environment variable `HF_TOKEN`; never put it in browser code or this repository. AI Media Lab and Audio Studio share an optional Hugging Face token held in page memory only. AI Movie Creator sends selected project context to a public community Space; AI Media Lab sends prompt + selected source image; Audio Studio sends narration text and any reference-voice clip to public Spaces.
- Service worker caches the app shell for offline access after the first successful visit.

## Free/open-source tools and models

The app links out to tools; the tools are not bundled into the static site.

| Tool/model | License / status | Intended role |
|---|---|---|
| [Gemma 4 E2B Mobile QAT](https://huggingface.co/google/gemma-4-E2B-it-qat-mobile-transformers) | Apache 2.0; 2.34 GB open weights | Local LLM candidate. The mobile QAT format is not verified as directly executable in this browser app. |
| [OmniVoice Amharic Specialist](https://huggingface.co/Lab-et/omnivoice-amharic) | Apache-2.0 | Integrated Amharic voice-over model via the EPFL LIGHT Lab Space; pronunciation still needs human review. |
| [MOSS-SoundEffect v2.0](https://huggingface.co/OpenMOSS-Team/MOSS-SoundEffect-v2.0) | Apache-2.0 | Integrated text-to-audio ambience and Foley generation (1–30 seconds). |
| [FLUX.1 Schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) | Apache-2.0 model weights | Hosted text-to-image through an inspected public ZeroGPU Space. |
| [LTX-Video 0.9.8 13B distilled](https://huggingface.co/Lightricks/LTX-Video-0.9.8-13B-distilled) | Model card license is `other`; verify current upstream terms for commercial use | Integrated text/image-to-video through the community `Shimti/shimti-ltx-video` ZeroGPU Space. |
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

AI Movie Creator uses a Netlify Function to call the public `kenken999/gemma-4-e4b-it-gm` Space's OpenAI-compatible `/v1/chat/completions` route. The application sends only the writing task, selected project context and creative direction—not the full IndexedDB project database. An optional `HF_TOKEN` is read server-side from Netlify environment variables and is never delivered to the browser. The function enforces same-origin requests, bounded input and a 54-second upstream timeout. The Gemma Space and route were inspected in source, but the actual Netlify-to-Space generation flow still requires branch-deploy acceptance testing.

The AI Media Lab and Audio Studio offer phone-first cloud generation through inspected public Hugging Face Gradio Spaces: FLUX.1 Schnell for text-to-image and LTX-Video 0.9.8 13B distilled for text/image-to-video. The browser uses the official @gradio/client JavaScript client. A user may enter a Hugging Face read token; it remains in page memory only and is never stored in localStorage, sessionStorage, or Netlify. Without a token, anonymous access may work with stricter shared limits. Uploaded source images are sent to the selected third-party Space for processing. Audio Studio connects to the public EPFL LIGHT Lab TTS Space using the OmniVoice Amharic specialist and to MOSS-SoundEffect v2.0 for SFX. Reference voice uploads are optional for voice cloning and must be owned by the user or used with permission. These audio requests run directly from the browser, so they do not go through Netlify's 60-second synchronous function limit. Space quota/queue limits still apply. The original local ComfyUI workflow and Python bridge remain in the source repository as an optional PC/GPU path.

## Android browser and Netlify deployment

- The app is a responsive installable PWA and is built as a static dist/ bundle by npm run build.
- netlify.toml configures Netlify to run tests, syntax checks and the production bundle before publishing.
- The Netlify site antenehe-ai-studio currently has team SSO access protection enabled for all deploys; users must be signed in to the authorized Netlify team to open it. This protection is not changed by this feature branch.
- The browser can generate without a local PC/GPU when the selected Hugging Face Space is running and the account has quota. A free Hugging Face account is documented with about 5 minutes/day of ZeroGPU time; anonymous use is about 2 minutes/day. Limits and Space availability can change. Inference Providers are pay-as-you-go and are not assumed to be free.
- The token field is memory-only and cleared when the page is reloaded or the user taps Clear token. Use a read-only Hugging Face token, never a write token.
- The app does not upload the complete studio database to Hugging Face. Each feature sends only its necessary context: the selected film-writing context to Gemma, prompt + source image to Media Lab, and narration text/reference audio or SFX prompt to Audio Studio.

### Legacy ComfyUI workflow note

The file `workflows/wan2.2-ti2v-5b-api.json` is a retained, optional legacy ComfyUI example for a local PC/GPU workflow. It is **not** the active AI Media Lab provider, is not called by the browser app, and requires the matching Wan2.2 model files and ComfyUI node versions to be installed locally. The active hosted video integration is LTX-Video 0.9.8 through the inspected Hugging Face Space. Do not confuse the legacy workflow filename or its model requirements with the current app's supported video provider.

## Current technical limits

- AI Movie Creator uses a hosting-specific same-origin function: Netlify Functions for Netlify deployments and Cloudflare Pages Functions on the dedicated Cloudflare preview branch. Both proxy the community-hosted Gemma 4 E4B Space. Audio Studio sends Amharic voice-over text to an OmniVoice Amharic specialist and ambience/Foley prompts to MOSS-SoundEffect v2.0. Both audio Space workflows were source-inspected and are currently reported as RUNNING/ZeroGPU, but live end-to-end Android generation and pronunciation/audio quality are not yet accepted. The remote model can queue, sleep or time out; Amharic spelling, cultural accuracy and dialogue quality require human review. The Space was inspected in source but not yet proven end-to-end through the user's protected Netlify deploy. AI Media Lab uses FLUX.1 Schnell for text-to-image and LTX-Video 0.9.8 13B distilled for text/image-to-video. A real 2-second portrait LTX Space smoke test has succeeded, but generation through the app UI, provider-to-Editor transfer and Android MP4 export still require acceptance testing.
- Video/image model quality and hardware compatibility have not been tested on the user's devices.
- The QC score is an internal review rubric, not an official Ethiopian film classification, award score or guarantee of festival selection.
- Final Video Editor is a lightweight browser NLE powered by WebAV 1.2.8 (MIT), with timeline trims, split/reorder, audio, Amharic title/subtitles and H.264/AAC MP4 export where WebCodecs are supported. It is not a full desktop NLE: advanced colour grading, multicam, keyframed effects and professional VFX are not included.
- Amharic TTS can mispronounce names, punctuation and local expressions. Have an Amharic speaker review pronunciation, dialect and performance before release. Sound effects may not be musically or culturally accurate; review each asset manually.

## Local development and tests

Requires Node.js 22+ (matches the `engines.node` requirement in `package.json`).

```bash
npm test
npm run check
npm run build
python3 -m http.server 8000
```

Open http://localhost:8000. ES modules and service workers require localhost or HTTPS.

Tests cover the department registry, project migration, Ethiopic Unicode, relational scene/shot validation, Fountain/CSV/SRT/VTT exports, ETB totals, manual QC scoring, readiness, Director prompts and filename handling. Browser/device rendering and model generation require separate human acceptance tests.

## Deployment status

**This branch is not deployed yet.** GitHub PR #2 remains the review gate. Netlify is paused due to exhausted operational credits. A Cloudflare Workers Builds private-preview path is prepared. The production branch cloudflare-production-hold publishes only a harmless static holding page; the full Studio runs only as a protected Worker Preview from feature/platinum-film-studio-v1. Enable Cloudflare Access protection for Previews before sharing any URL. The GitHub repository is currently PUBLIC; Cloudflare Access does not hide the repository source.

## License

The Antenehe AI STUDIO application code is MIT licensed. Third-party models, datasets, tools and generated voices retain their own licenses and attribution requirements; review the upstream license before commercial use.



## Final Video Editor — v0.9.0

- Built into Post-production as a separate Final Video Editor view.
- Uses [WebAV 1.2.8](https://github.com/WebAV-Tech/WebAV), MIT-licensed and based on browser WebCodecs. Its pinned modules load from esm.sh on first use; internet access is needed to load the SDK.
- Imports local video, image and audio files and stores source media in a dedicated IndexedDB object store. Media files are not uploaded to Netlify or Hugging Face.
- Supports timeline start, source IN, duration, volume, reorder and split-at-playhead; add Amharic title/subtitle overlays; preview and export MP4.
- H.264/AAC export requires the Android browser/device codecs to pass the live capability check. Output is streamed to OPFS where available; a bounded in-memory fallback is used otherwise.
- Project JSON backup contains edit metadata, not source media bytes. Keep a separate copy of original footage/audio/images.
- A 5–15 second test export is required before longer renders. Phone heat, RAM, storage and encoder capacity limit feature-length rendering; long exports are not guaranteed on mobile.
- Advanced colour grading, multicam, keyframe automation, proxies and professional VFX remain outside this lightweight browser editor.


## Cloudflare Workers Builds private preview

The Netlify team currently has no operational credits available for deployment. The repo therefore uses Cloudflare Workers Builds and Worker Previews, the recommended Git-connected workflow for new web applications.

- Connect the existing GitHub repository: antenehemasresha4-rgb/antenehe-ai-studio. GitHub currently reports this repo as PUBLIC; Cloudflare Access protects the preview URL but does not hide the repository source.
- Set cloudflare-production-hold as the Worker production branch. That branch uses a static-only Wrangler config and intentionally publishes only a neutral holding page; it does not expose the Studio or API.
- Build command: npm run test && npm run check && npm run build. Build output directory: dist. Root directory: repository root. Node version: 22.
- The actual Studio remains on feature/platinum-film-studio-v1 and is served as a Worker Preview. src/worker.js serves static assets and maps /api/movie-ai to the protected handler. Wrangler Preview config sets APP_MODE=private-preview; production config disables the Movie AI endpoint.
- Enable Protect with Cloudflare Access in the Workers setup wizard and verify authentication on the Worker Preview URL in an Incognito browser. Worker Previews are public by default unless Access is enabled.
- Cloudflare Workers Builds supports Git-connected deployments and branch previews. Wrangler 4.135.0+ is required for Worker Previews; this repo pins 4.173.1. Source: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ https://developers.cloudflare.com/workers/previews/get-started/ https://developers.cloudflare.com/workers/previews/
- The Studio is not deployed or Access-protected until the owner links the GitHub repo in Cloudflare and completes the Dashboard steps. Do not treat a branch preview URL as private until Access is enabled and tested in a signed-out browser.


## Cloudflare Workers Builds — private preview

- Build command: npm run test && npm run check && npm run build
- Deploy command: npx wrangler deploy
- Preview command: npx wrangler preview
- Node.js 22; Wrangler 4.173.1 is pinned in package.json (Cloudflare Previews require 4.135.0+).
- Production branch cloudflare-production-hold uses wrangler.hold.jsonc and serves only cloudflare-hold.html. It has no Studio API.
- Preview branch feature/platinum-film-studio-v1 uses wrangler.jsonc; preview vars set APP_MODE=private-preview, while the production vars keep the API disabled.
- Enable Protect with Cloudflare Access in the Workers setup wizard before sharing a Preview URL. Configure CF_ACCESS_TEAM_DOMAIN and CF_ACCESS_AUD in Preview variables before using Movie Creator.
- GitHub currently reports this repository as PUBLIC. Cloudflare Access does not hide repository source. Change visibility to Private in GitHub Settings if source confidentiality is required.


## Kaggle AI Film Factory — v0.9.0

The Kaggle workflow moves GPU inference off the Android phone and into the user's own Kaggle Notebook session.

- Notebook: `kaggle/antenehe_film_factory.ipynb`
- Studio bridge: `kaggle-bridge.js` adds **Settings → Kaggle AI Film Pipeline → Export Kaggle Project ZIP**.
- Export package contains the project JSON, Fountain screenplay, storyboard-prompt CSV, voice-line CSV, shots CSV and SRT/VTT. It intentionally excludes local media binaries and all secrets.
- The notebook consumes the ZIP as a Kaggle Dataset, generates short Wan2.1 T2V 1.3B scene clips, optionally synthesizes Amharic narration with `gheero-Leyu/amharic-omnivoice-tts`, assembles an MP4 with FFmpeg and emits `antenehe-kaggle-result.zip`.
- Bring the resulting `final.mp4` back to the Studio through **Final Video Editor → Add media**. The editor stores the imported clip in local IndexedDB; no upload to the Studio server occurs.
- First run defaults to one 3-second clip. Increase the batch only after validating generation quality, runtime and available GPU quota. 30 minutes of final film does not mean 30 minutes of GPU runtime, and this workflow does not promise daily unlimited video generation.
- Kaggle quota and hardware are account/resource dependent. Kaggle documents up to 30 GPU hours per week in typical conditions and notebook execution sessions up to 12 hours; the available quota may be higher or lower depending on demand. GPU availability and session limits can change. Check the quota shown in the user's Kaggle account before long renders.
- Wan2.1 model card recommends 480p for stable T2V 1.3B output. The notebook defaults to a 480×832 portrait canvas for mobile delivery (same pixel count as 832×480, but not the upstream reference orientation); switch to landscape if the portrait test is unstable. Model-card timing on RTX 4090 is not a performance promise for Kaggle P100/T4 hardware. The model is optimized for English/Chinese prompts, so use human-reviewed English visual prompts and keep Amharic dialogue/subtitles in their own files.
- OmniVoice Amharic is an optional Apache-2.0 model. The model card's evaluation table still has TBD subjective metrics; review dialect, names, emotion and pronunciation with an Amharic speaker before release.

The Kaggle notebook has syntax validation in CI, but actual GPU generation must be accepted on the user's Kaggle account; GitHub CI does not emulate Kaggle hardware.


## Original Amharic sample film

The Command Center offers an original sample project titled **የተመለሰው ቁልፍ**. It includes five scenes, three fictional characters with locked wardrobe and voice notes, eight storyboard frames with English image-generation prompts, eight camera shots, dialogue and ambience cues, Amharic SRT subtitles, fictional locations, production tasks and a sample ETB 20,200 planning budget. It is validated against project schema v5 and deliberately leaves human quality-control evidence unchecked.

On an empty project, the Command Center displays the sample offer. On a project containing user data, choosing **Load sample film** opens an in-page replacement confirmation; Cancel or Escape leaves the current project unchanged. Export a JSON Backup before intentionally replacing a project.

The Kaggle Project ZIP exports the project's target duration (eight minutes for this sample), along with `storyboard-prompts.csv`, `voice-lines.csv`, shots and subtitles. The Kaggle Media Lab notebook is an experimental batch workflow, not a live in-app generator; the first run must use a small shot count and real Kaggle GPU compatibility is still to be measured.

## TikTok Growth Command Center — local-first

The Studio includes a separate creator-operations workspace for **@antenehe_**.

- Record weekly TikTok/Metricool KPI snapshots and compare the latest two reporting weeks.
- Keep video-level metrics, including views, likes, comments, shares, and a calculated interaction-per-view rate.
- Plan content by date, pillar, format, hook, CTA and editorial status. These statuses are internal planning labels only.
- Export a complete JSON backup or export/import video rows as CSV. CSV import requires date, caption and views; it recognizes common aliases such as published date, description and video views. Optional columns include url, duration, likes, comments, shares and followersGained.
- Growth data is stored separately in browser localStorage under the key antenehe-tiktok-growth-v1; it does not modify film-project IndexedDB data.

**Connection and publishing boundary:** the in-app Growth Center remains local-first and does not call TikTok or Metricool APIs; it does not publish, schedule, approve, edit or delete posts. Analytics can be imported manually from Metricool/TikTok or reviewed through the separately connected Metricool integration in ChatGPT. No TikTok content is released without the account owner's explicit approval.

The interaction-per-view calculation is (likes + comments + shares) / views. It is not TikTok's official reach-based engagement rate. A zero-view video has no calculated rate. Browser-local data is not encrypted; use JSON export for a backup and avoid entering confidential information on a shared device.
