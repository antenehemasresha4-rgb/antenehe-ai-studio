# Antenehe AI STUDIO — Platinum Film Workspace

**Amharic-first · Android-first · Free-first · Open-source models**

A browser-based production management workspace for Ethiopian filmmakers. It connects a film's development path from story and screenplay through camera planning, production, sound, post-production, localization, quality review, campaign planning and ETB budgeting.

## Product architecture

The Command Center plus 14 production departments form the 15-department workspace. The new AI Movie Creator sends Amharic-first writing tasks (concept, three-act outline, scenes, screenplay, characters, storyboard and art-direction prompts) to a community-hosted Gemma 4 E4B Hugging Face Space through a same-origin Netlify Function. AI drafts are stored in the local project and can be appended to the screenplay. A generated visual-direction prompt can be handed off directly to AI Media Lab, where FLUX creates the still image and Wan2.2 can animate a selected still into a short clip. The separate AI Film Director still compiles specialist prompts; it is not a text inference engine.

1. Command Center — project progress, readiness and department overview.
2. AI Writers' Room — story beats, stakes, turning points and dramatic structure.
3. Screenplay — Amharic screenplay editor and Fountain export.
4. Character Bible — role, appearance, wardrobe, voice and character arc.
5. Storyboard & Previs — visual frame briefs and storyboard prompt records.
6. Cinematography — linked shots, lens, angle, camera movement, lighting and color.
7. Locations & Set Design — location scouting, permissions, props and art direction.
8. Production Manager — scene breakdown, cast, call tasks, schedule and logistics.
9. Sound Department — dialogue, ambience, Foley, music cues and recording notes.
10. Post-production — local media preview, edit decisions and delivery checklist.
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
- No in-app user account or cloud project database is used. The current Netlify site is protected by team SSO. For AI Movie Creator, an optional read-only Hugging Face token may be stored as the Netlify Function environment variable `HF_TOKEN`; never put it in browser code or this repository. AI Media Lab has its own optional token field held in page memory only.
- Service worker caches the app shell for offline access after the first successful visit.

## Free/open-source tools and models

The app links out to tools; the tools are not bundled into the static site.

| Tool/model | License / status | Intended role |
|---|---|---|
| [Gemma 4 E2B Mobile QAT](https://huggingface.co/google/gemma-4-E2B-it-qat-mobile-transformers) | Apache 2.0; 2.34 GB open weights | Local LLM candidate. The mobile QAT format is not verified as directly executable in this browser app. |
| [Amharic OmniVoice TTS](https://huggingface.co/gheero-Leyu/amharic-omnivoice-tts) | Apache 2.0; ~612 MB | Amharic TTS candidate; pronunciation/runtime still need validation. |
| [MMS Amharic TTS fine-tune](https://huggingface.co/natidotnet/mms-tts-amharic-finetuned) | CC BY 4.0; ~36 MB | Small TTS candidate; attribution is required. Check the upstream card and data terms. |
| [FLUX.1 Schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) | Apache-2.0 model weights | Hosted text-to-image through an inspected public ZeroGPU Space. |
| [Wan2.2 TI2V-5B](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B) | Apache-2.0 model weights | Hosted image-to-video through an inspected public ZeroGPU Space. |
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

The AI Media Lab offers phone-first cloud generation through two inspected public Hugging Face Gradio Spaces: FLUX.1 Schnell for text-to-image and Wan2.2 TI2V-5B for image-to-video. The browser uses the official @gradio/client JavaScript client. A user may enter a Hugging Face read token; it remains in page memory only and is never stored in localStorage, sessionStorage, or Netlify. Without a token, anonymous access may work with stricter shared limits. Uploaded source images are sent to the selected third-party Space for processing. The original local ComfyUI workflow and Python bridge remain in the source repository as an optional PC/GPU path.

## Android browser and Netlify deployment

- The app is a responsive installable PWA and is built as a static dist/ bundle by npm run build.
- netlify.toml configures Netlify to run tests, syntax checks and the production bundle before publishing.
- The Netlify site antenehe-ai-studio currently has team SSO access protection enabled for all deploys; users must be signed in to the authorized Netlify team to open it. This protection is not changed by this feature branch.
- The browser can generate without a local PC/GPU when the selected Hugging Face Space is running and the account has quota. A free Hugging Face account is documented with about 5 minutes/day of ZeroGPU time; anonymous use is about 2 minutes/day. Limits and Space availability can change. Inference Providers are pay-as-you-go and are not assumed to be free.
- The token field is memory-only and cleared when the page is reloaded or the user taps Clear token. Use a read-only Hugging Face token, never a write token.
- The app does not send the studio project database to Hugging Face. Only the prompt and the selected image upload are sent for generation.
## Current technical limits

- AI Movie Creator now calls a community-hosted Gemma 4 E4B Space through a Netlify Function. The remote model can queue, sleep or time out; Amharic spelling, cultural accuracy and dialogue quality require human review. The Space was inspected in source but not yet proven end-to-end through the user's protected Netlify deploy. AI Media Lab uses FLUX.1 Schnell for text-to-image and Wan2.2 TI2V-5B for image-to-video; the selected generation Spaces still require owner-side Android acceptance testing.
- Video/image model quality and hardware compatibility have not been tested on the user's devices.
- The QC score is an internal review rubric, not an official Ethiopian film classification, award score or guarantee of festival selection.
- A browser-based media preview is not an NLE. Final film assembly, sound mixing, titles, subtitles burn-in and MP4 rendering are not automated in this release. Use Kdenlive, Shotcut, FFmpeg or another editor for the final master.
- Amharic TTS model cards are candidates, not proof of natural voice quality. Have an Amharic speaker review pronunciation, dialect and performance before release.

## Local development and tests

Requires Node.js 20+.

```bash
npm test
npm run check
npm run build
python3 -m http.server 8000
```

Open http://localhost:8000. ES modules and service workers require localhost or HTTPS.

Tests cover the department registry, project migration, Ethiopic Unicode, relational scene/shot validation, Fountain/CSV/SRT/VTT exports, ETB totals, manual QC scoring, readiness, Director prompts and filename handling. Browser/device rendering and model generation require separate human acceptance tests.

## Deployment status

**This branch is not deployed.** GitHub PR #2 remains the review gate. Netlify configuration is prepared, but no production deploy or access-control change has been made. The Netlify site currently requires team SSO. The default branch and its current deployment settings remain unchanged. Before release, run the Android browser smoke test, verify one image and one video output, confirm token clearing, and approve the PR.

## License

The Antenehe AI STUDIO application code is MIT licensed. Third-party models, datasets, tools and generated voices retain their own licenses and attribution requirements; review the upstream license before commercial use.

