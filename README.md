> **Deployment note:** This is the current public-hosting guide. For the legacy private-preview setup, see [CLOUDFLARE-PREVIEW.md](CLOUDFLARE-PREVIEW.md).

# Antenehe AI STUDIO — Professional AI Amharic Movie Making Studio

**Amharic-first · Cross-device · Installable PWA · Open-source models**

A responsive browser-based production management workspace for Ethiopian filmmakers. The interface adapts to phones, tablets, laptops and desktop screens, with Amharic and English UI, keyboard-accessible navigation, light/dark system themes and an installable PWA shell. It connects a film's development path from story and screenplay through camera planning, production, sound, post-production, localization, quality review, campaign planning and ETB budgeting.

## Product architecture

The Command Center plus 14 production departments form the 15-department workspace. Post-production includes a separate Final Video Editor tool. The AI Movie Creator sends Amharic-first writing tasks through the Supabase `studio-generate` Edge Function to the official `huggingface-projects/gemma-4-e4b-it` Gradio `/chat` endpoint. It includes a structured **Storyboard Batch** task that generates 8–12 distinct shots for an existing scene, or a smaller final batch when only a few shots remain. The scene is explicitly selected; every returned shot must use that exact scene ID and the requested batch size, with unique frame numbers, English generation prompts and duplicate detection before append-only import into the local project. AI drafts remain in local project storage. Visual prompts can be handed to AI Media Lab, where FLUX creates still images and the default WaveForcing-1.3B Space creates short 832×480, 16 FPS video clips through its published Gradio API contract. LTX-2.5 remains an optional 22B high-quality alternative with a separate Community License and higher shared ZeroGPU quota use. Audio Studio connects to the EPFL LIGHT Lab Space's OmniVoice Amharic specialist (non-commercial testing only because its upstream base is CC-BY-NC-4.0) and MOSS-SoundEffect for ambience/Foley. The Kaggle Film Factory uses Chatterbox Amharic (CC-BY-SA-4.0 adapter over an MIT base) for the batch voice workflow. Shared GPU queues and quotas still apply; CI checks provider API contracts but does not run model inference. The separate AI Film Director compiles specialist prompts; it is not a text inference engine.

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
- Local project media remains in IndexedDB/localStorage by default. Preview uses browser object URLs. When you explicitly submit a prompt or upload a reference image/audio for a cloud AI generation, only the selected prompt/context and uploaded reference file are sent to the chosen Supabase/Hugging Face provider; the complete project database is not uploaded.
- Supabase email/password accounts manage sign-in, member/owner roles and daily AI usage counters. Film projects and source media remain local in IndexedDB/localStorage; account registration does not upload project files. Owner status is never self-selected in the browser: it must be granted server-side after the owner's Supabase account exists and its email is confirmed. Public visitors retain local editing, prompt-building, project planning and backup/restore tools without signing in. Guests also receive one server-metered AI attempt per feature/day using a keyed IP digest. Verified registered members receive higher per-feature daily limits. AI Movie Creator routes text requests through the `studio-generate` Supabase Edge Function; guest and member quotas are enforced there. Image/Video/Voice/SFX requests consume one daily app quota through Supabase before calling public Hugging Face Spaces from the browser. Media attempts still count if the upstream provider fails; the UI reports this explicitly. Text-generation quota is restored server-side when the Gemma request fails. These quotas limit use through the Studio UI, not direct access to those public Spaces; Hugging Face providers retain their own queues, limits and availability. Any optional Hugging Face token for browser-based media tools stays in page memory only. The optional text-model `HF_TOKEN` is stored only as a Supabase Edge Function secret.
- Service worker caches the app shell for offline access after the first successful visit.

## Free/open-source tools and models

The app integrates public model Spaces through their documented APIs; model weights and GPU hardware are not bundled into the static site.

| Tool/model | License / status | Intended role |
|---|---|---|
| [Gemma 4 E4B IT](https://huggingface.co/google/gemma-4-e4b-it) | Apache-2.0 | Integrated Amharic story and screenplay writing through the official Hugging Face Space. |
| [Chatterbox Amharic](https://huggingface.co/gabar-tech/chatterbox-amharic) (adapter; [MIT base](https://huggingface.co/ResembleAI/chatterbox)) | CC-BY-SA-4.0 adapter + MIT base | Kaggle Film Factory Amharic TTS; include attribution and comply with share-alike terms. Default model voice is available; voice cloning requires informed consent. |
| [OmniVoice Amharic Specialist](https://huggingface.co/Lab-et/omnivoice-amharic) | Fine-tune metadata says Apache-2.0; upstream base is CC-BY-NC-4.0 | Audio Studio preview only; non-commercial testing only. Commercial rights are not cleared. |
| [MOSS-SoundEffect v2.0](https://huggingface.co/OpenMOSS-Team/MOSS-SoundEffect-v2.0) | Apache-2.0 | Integrated text-to-audio ambience and Foley generation (1–30 seconds). |
| [FLUX.1 Schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) | Apache-2.0 model weights | Hosted text-to-image through an inspected public ZeroGPU Space. |
| [WaveForcing-1.3B](https://huggingface.co/SJTU-DENG-Lab/WaveForcing-1.3B) | Apache-2.0 | Default hosted video generator through [WaveForcing Space](https://huggingface.co/spaces/hugging-apps/wave-forcing): 832×480, 16 FPS, 4-step/5-step, 3.75–12 second text-to-video clips. Shared ZeroGPU A10G queue/quota applies; no soundtrack or image-to-video. |
| [LTX-2.5](https://huggingface.co/Lightricks/LTX-2.5-Diffusers) | LTX-2.x Community License (not Apache) | Optional higher-quality 22B two-stage video generation, native 24 FPS, synchronized audio and image-to-video through the official Lightricks ZeroGPU Space. Commercial-use obligations apply by entity revenue; shared xlarge uses 2× quota. |
| [Wan2.2 TI2V-5B](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B) | Apache-2.0 model weights | Optional self-hosted/local GPU experiment only. No public Wan Space is configured as a fallback in AI Media Lab. |
| [Wan2.1 T2V 1.3B](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B) | Apache 2.0 open weights | Kaggle Film Factory free-GPU notebook for multi-shot rendering. The model card reports 8.19 GB VRAM for the 1.3B model; Kaggle session/quota availability is not guaranteed, and it is not phone-native. |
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

AI Movie Creator sends the selected task, relevant project context and creative direction—not the full local project database—to the Supabase `studio-generate` Edge Function. The function uses the official `huggingface-projects/gemma-4-e4b-it` Gradio `/chat` queue API, with bounded task-specific token budgets and one limited continuation round for incomplete output. It validates the Supabase session server-side, checks email verification, reserves the server-metered quota and restores the quota when upstream generation fails. An optional server-side `HF_TOKEN` may be configured only as a Supabase Edge Function secret; it is never delivered to the browser. A user-supplied read token is request-scoped and is not persisted. The provider endpoint and schema are CI-tested without spending GPU inference quota.

The AI Media Lab and Sound Department Audio Studio offer phone-first cloud generation through inspected public Hugging Face Gradio Spaces: FLUX.1 Schnell for text-to-image and WaveForcing-1.3B as the default text-to-video model (832×480, 16 FPS, 4-step/5-step). LTX-2.5 remains an optional higher-quality text/image-to-video alternative (two-stage latent upscaling, native 24 FPS and synchronized audio) with higher ZeroGPU quota use. The browser uses the official @gradio/client JavaScript client. A user may enter a Hugging Face read token; it remains in page memory only and is never stored in localStorage, sessionStorage or the Studio backend. Without a token, anonymous access may work with stricter shared limits. Uploaded source images are sent to the selected third-party Space for processing. Audio Studio connects to the public EPFL LIGHT Lab TTS Space using the OmniVoice Amharic specialist for non-commercial testing only; the upstream base model is CC-BY-NC-4.0, so commercial use is not cleared. MOSS-SoundEffect v2.0 is used for SFX. The Kaggle Film Factory uses Chatterbox Amharic for the batch Amharic narration path. Reference voice uploads are sent to the selected TTS Space for processing; use only your own voice or a recording whose speaker has given informed consent. Audio generation runs directly from the browser to the selected Spaces. Space quota/queue limits still apply. The original local ComfyUI workflow JSON and Python bridge remain as source-only optional PC/GPU assets; they are excluded from the cloud PWA bundle and offline cache.

## Android browser and online deployment

- Antenehe AI STUDIO is an installable Progressive Web App (PWA). It is served over HTTPS and has a web app manifest, Android launcher icons, Apple touch icon and an app-scoped standalone display mode.
- On Android Chrome, open the live Studio, go to **Command Center → Install Antenehe AI STUDIO**, then tap **Install app** when the browser makes the native prompt available. If the native prompt is not shown, open Chrome's **⋮** menu and choose **Install app** or **Add to Home screen**.
- On iPhone/iPad, open the Studio in Safari, tap **Share → Add to Home Screen**, enable **Open as Web App**, then tap **Add**.
- On desktop Chrome/Edge, use the Install icon in the address bar or the browser menu's install action.
- The installed PWA opens in its own app window. It is not an Android APK and does not require a Play Store listing; installation is handled by the browser and operating system.
- The v0.14.3 Service Worker precaches the app shell, first-party JavaScript modules, manifest and launch icons; cache revision v34 forces an update of the current UI and media handoff. After the first successful online load, the shell and local IndexedDB project can reopen offline. AI generation, Supabase account features, remote model inference and first-time remote SDK downloads still require internet.
- Project and media data remain in this browser's IndexedDB/localStorage. Installing the PWA does not create a cloud backup or move data to another phone. Export a JSON Backup before clearing browser data, uninstalling or changing devices.
- LTX-2.5 uses the LTX-2.x Community License, not Apache-2.0. The model creator states commercial use is available without a separate paid agreement for entities below US$10M annual revenue; entities at or above that threshold need a commercial agreement. The app requires users to acknowledge the license and links the full agreement.
- LTX-2.5 public Space access can be tried without a token; an optional Hugging Face read-only token stays in page memory only and may associate requests with the user's account. Its `xlarge` GPU allocation consumes 2× quota. A Free Hugging Face account includes 5 minutes of daily ZeroGPU quota; an unauthenticated visitor gets 2 minutes. The quota resets 24 hours after first GPU use, and xlarge requests consume 2× quota; this is often insufficient for repeated high-quality clips. Start with 2 seconds. Do not add pre-paid credits if you want to avoid provider charges. Prompt enhancement is enabled by default and runs on a separate helper Space before video inference; it may add queue latency and falls back to the original prompt if unavailable.
- Cloudflare Workers is the sole public release host. The unused Netlify adapter and duplicate Cloudflare Access AI proxy have been removed; current AI writing runs through the Supabase Edge Function.
- Public access is provided by the Cloudflare `workers.dev` endpoint. The active Worker uses `src/worker.js` with the `wrangler.jsonc` Static Assets binding: the build produces `dist/`, Cloudflare serves those assets through `ASSETS`, and `/api/*` returns a safe 404. GitHub Actions validates and deploys this same Static Assets configuration only from `main` after CI passes and only when the Cloudflare deployment secret is available. The obsolete GitHub-source proxy has been removed.
- The browser can generate without a local PC/GPU when the selected Hugging Face Space is running and the account has quota. Hugging Face Spaces/ZeroGPU availability and limits may change; hosted inference is not represented as unlimited.
- The token field is memory-only and cleared when the page is reloaded or the user taps Clear token. Use a read-only Hugging Face token, never a write token.
- The app does not upload the complete studio database to Hugging Face. Each feature sends only its necessary context: the selected film-writing context to Gemma, prompt + source image to Media Lab, and narration text/reference audio or SFX prompt to Audio Studio.

## Generated media handoff — v0.14.3

- LTX-2.5 fixed-duration mode exposes the Space's 1–5 second control. Optional Auto length lets the model duration head choose a clip up to 15 seconds. Auto length reserves GPU capacity for the 15-second worst case, even when the model returns a shorter clip.
- When a generated MP4 or image file can be fetched from the Space, the Studio stores the media bytes in the project's IndexedDB `mediaAssets` store and creates a Final Editor timeline asset. The Editor opens with the clip already present.
- Audio Studio is embedded in the Sound Department. Generated non-commercial OmniVoice preview audio and MOSS audio are fetched, stored in IndexedDB and added to the Editor audio track when the Space file permits browser retrieval. A Download link remains available when local retrieval fails.
- Project JSON backup stores timeline metadata; the media bytes remain in IndexedDB. Download original media separately before clearing browser data or moving devices.
- LTX-2.5 can generate up to 15 seconds in its Auto length mode. A feature film is assembled from many reviewed clips. The app does not promise unlimited free GPU capacity or automatic consistency across 180+ shots.

## Current technical limits

- AI Movie Creator uses the Supabase `studio-generate` Edge Function for authenticated text generation and server-side quota enforcement. Its public Gemma Space endpoint is verified by CI at the API-contract level; actual GPU inference remains subject to Space queue/availability. Audio Studio sends Amharic voice-over text to the non-commercial OmniVoice preview Space and ambience/Foley prompts to MOSS-SoundEffect v2.0. Do not use OmniVoice output in monetized content; use the Chatterbox Amharic Kaggle path for commercial projects. Both audio Space workflows were source-inspected and are currently reported as RUNNING/ZeroGPU, but live end-to-end Android generation and pronunciation/audio quality are not yet accepted. The remote model can queue, sleep or time out; Amharic spelling, cultural accuracy and dialogue quality require human review. The Space was inspected in source; live end-to-end Amharic voice synthesis still requires a browser acceptance test. AI Media Lab uses FLUX.1 Schnell for text-to-image and WaveForcing-1.3B for default short text-to-video. LTX-2.5 remains an optional higher-quality text/image-to-video alternative. Provider contracts are checked in CI; actual generation and output quality still require real device acceptance testing.
- The current browser workflow saves generated video and audio into the local Final Editor timeline when the remote file is retrievable. Verify the generated character continuity, Amharic pronunciation and export on the target device before release.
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

**Current release candidate:** v0.14.3 on branch `ux/smart-simple-studio-v0-14-0`; PR #17 remains Draft and unmerged. Production is not replaced by this branch.

- Production URL: https://antenehe-ai-studio.antenehemasresha4.workers.dev/
- Production application remains v0.13.5 until the owner approves and promotes the release.
- The candidate keeps the existing Vanilla JavaScript PWA and Cloudflare Static Assets architecture. It does not migrate to another framework or hosting builder.
- CI checks source tests, JavaScript syntax, responsive browser workflows, public provider API contracts, Kaggle notebook structure, Worker dry-runs and packaging. These checks do not spend model GPU quota.
- WaveForcing live inference has returned a 60-frame MP4, but that asset has not yet been downloaded and visually reviewed. Live Gemma, OmniVoice demo, LTX inference, a reviewed Chatterbox-generated Amharic MP4, real Kaggle GPU execution and real Android-device export remain separate acceptance gates.
- This is an AI-assisted production workspace, not yet a one-click feature-film generator. Movie Creator creates writing/storyboard material; Media Lab and Audio Studio generate individual assets; Kaggle Film Factory and the Final Video Editor provide the render/assembly path. Automatic lip-sync and a feature-length finished film are not claimed.
- Production deployment is not triggered by a feature-branch or pull-request run. The corrected workflow deploys the same Static Assets Worker configuration already used by production, and only from `main` after CI passes.
- Do not clear browser storage before verifying a JSON backup and separately preserving original media. The app is a PWA, not a signed Android APK.

## License

The Antenehe AI STUDIO application code is MIT licensed. Third-party models, datasets, tools and generated voices retain their own licenses and attribution requirements; review the upstream license before commercial use.



## Final Video Editor — v0.14.3

- Built into Post-production as a separate Final Video Editor view.
- Uses [WebAV 1.2.8](https://github.com/WebAV-Tech/WebAV), MIT-licensed and based on browser WebCodecs. Its pinned modules load from esm.sh on first use; internet access is needed to load the SDK.
- Imports local video, image and audio files and stores source media in a dedicated IndexedDB object store. Local imports stay on-device. When AI generation is requested, selected prompts/reference files go to the configured Hugging Face Space; generated files are fetched back and stored locally when browser retrieval succeeds.
- Supports timeline start, source IN, duration, volume, reorder and split-at-playhead; add Amharic title/subtitle overlays; preview and export MP4.
- H.264/AAC export requires the Android browser/device codecs to pass the live capability check. Output is streamed to OPFS where available; a bounded in-memory fallback is used otherwise.
- Project JSON backup contains edit metadata, not source media bytes. Keep a separate copy of original footage/audio/images.
- A 5–15 second test export is required before longer renders. Phone heat, RAM, storage and encoder capacity limit feature-length rendering; long exports are not guaranteed on mobile.
- Advanced colour grading, multicam, keyframe automation, proxies and professional VFX remain outside this lightweight browser editor.


## Kaggle Film Factory — v0.14.3

The optional Kaggle workflow moves batch video generation off the Android phone and into the user's own Kaggle Notebook session. It uses **Wan2.1 T2V 1.3B** as a smaller local-GPU fallback and **Chatterbox Amharic** for narration/dialogue. The adapter is CC-BY-SA-4.0 over an MIT base; the result ZIP includes model attribution. The primary in-app video model is now WaveForcing-1.3B via a free shared ZeroGPU Space; LTX-2.5 is an optional high-quality alternative.

- Main notebook: [`kaggle/antenehe_film_factory.ipynb`](https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/blob/ux/smart-simple-studio-v0-14-0/kaggle/antenehe_film_factory.ipynb).
- Studio bridge: `kaggle-bridge.js` exports project JSON, screenplay, storyboard prompts, character/location bibles, voice lines, shots, subtitles and a validated `render-plan.json` / `render-plan.csv` into a versioned ZIP.
- Feature-film coverage: default target is 15 minutes at 5 seconds per shot (180 distinct English visual prompts). Duplicate prompts and Amharic-only visual descriptions do not count. The Notebook consumes the validated render-plan CSV, and full-film mode stops when genuine prompt coverage is incomplete; it never pads runtime with repeated prompts.
- Model: [Wan-AI/Wan2.1 T2V 1.3B](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B), 832×480, 16 FPS, text-to-video; Amharic narration is generated with Chatterbox Amharic (CC-BY-SA-4.0 adapter + MIT base).
- Reference images are not copied from browser IndexedDB. Attach them separately as a private Kaggle Dataset; accepted names include `<scene_id>.png` and `<scene_id>_frame_01.png`.
- The checked-in first-run setting is `MAX_SHOTS = 3` to validate a short preview containing an Amharic dialogue cue. The notebook checkpoints validated clips and fingerprints prompts/settings so completed shots can be reused after interruption. Change `MAX_SHOTS` only after reviewing the first output; Kaggle GPU quotas and session availability vary and are not controlled by the Studio.
- Wan2.1 T2V 1.3B is the current Kaggle visual fallback. The notebook uses Diffusers with CPU offload and VAE slicing/tiling, checkpoints completed shots, fingerprints prompts/settings to prevent stale clip reuse, and releases video-model memory before loading Chatterbox Amharic TTS. Actual speed and memory use depend on the Kaggle GPU assigned to the session.
- The notebook rejects storyboard shots without a usable English visual generation prompt instead of silently creating generic footage; Amharic screenplay and dialogue remain preserved in the project package.
- The notebook emits individual scene clips, an H.264/AAC `final.mp4`, voice WAVs, UTF-8 SRT and a result manifest. Amharic dialogue uses supplied subtitle start times when available; generated audio duration is recorded and mixed at the cue offset. Optional Noto Sans Ethiopic subtitle burn-in is attempted; the SRT sidecar remains available if FFmpeg/libass/font support is unavailable. Voice tracks are scene/timestamp-aligned, not frame-accurate lip-sync.
- Wan2.1 T2V 1.3B weights are published under Apache-2.0. Chatterbox Amharic uses a CC-BY-SA-4.0 adapter over an MIT base; include attribution, follow share-alike terms and retain the Resemble PerTh watermark. The Audio Studio OmniVoice preview uses an upstream CC-BY-NC-4.0 base and is not cleared for commercial use.
- Wan2.1 T2V 1.3B is the Kaggle fallback and uses the notebook's GPU offload path. Its real speed and stability depend on the assigned GPU; the first 1–3-shot Kaggle run is the hardware acceptance test.
- The notebook supports optional per-character voice cloning: attach consented, private `voice_profiles/<speaker-name>.wav` recordings (at least 10 seconds) as a separate Kaggle Dataset. Without a matching profile it uses Chatterbox's default model voice. The notebook disables reference voice cloning by default; set `VOICE_CLONING_CONSENT_CONFIRMED = True` only when each speaker has given informed consent. The result manifest records the TTS model, license and voice timeline without exposing local reference-file paths. [Kaggle GPU quota guide](https://www.kaggle.com/docs/efficient-gpu-usage).

The repository validates notebook JSON and compiles every Python code cell in CI. GitHub CI does not run the notebook on the user's Kaggle account; the first three-shot notebook run is the actual hardware and Amharic-voice acceptance test.


## Original Amharic sample film

The Command Center offers an original sample project titled **የተመለሰው ቁልፍ**. It includes five scenes, three fictional characters with locked wardrobe and voice notes, eight storyboard frames with English image-generation prompts, eight camera shots, dialogue and ambience cues, Amharic SRT subtitles, fictional locations, production tasks and a sample ETB 20,200 planning budget. It is validated against project schema v5 and deliberately leaves human quality-control evidence unchecked. Its eight unique prompts cover only 40 seconds at the default five-second shot length; it is a workflow sample, not a ready-made 15-minute film.

On an empty project, the Command Center displays the sample offer. On a project containing user data, choosing **Load sample film** opens an in-page replacement confirmation; Cancel or Escape leaves the current project unchanged. Export a JSON Backup before intentionally replacing a project.

The Kaggle Project ZIP now includes `film-bible.json`, `character-bible.csv` and `location-bible.csv` alongside storyboard prompts, voice lines, shots and subtitles. The retired Cinema Production and legacy Media Lab notebooks have been removed; the Film Factory is the only supported Kaggle notebook. The current notebook filters voice lines to scenes included in the render and mixes them into the MP4 at scene-level offsets. This is not frame-accurate lip-sync; review timing, pronunciation and subtitle conformance before release.


## Supabase integration branch — public access and quotas

See [SUPABASE-AUTH-SETUP.md](SUPABASE-AUTH-SETUP.md) for Auth dashboard settings, owner sign-up, and release steps. Public guest limits through the Studio are one attempt per feature/day. Registered member limits through the Studio are Text 5 successful responses/day, Image 2 attempts/day, Video 1 attempt/day, Voice 3 attempts/day, and Sound FX 3 attempts/day. Owner bypasses application-level quotas; provider limits are not bypassed. The public Hugging Face Spaces used by browser media tools remain independently accessible outside the app. The `ux/smart-simple-studio-v0-14-0` branch includes the simplified UI and generated-media handoff; it does not change the production Worker until explicitly promoted.
