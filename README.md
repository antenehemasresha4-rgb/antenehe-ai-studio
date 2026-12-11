# Antenehe AI STUDIO — Platinum Film Workspace

**Amharic-first · Android-first · Free-first · Open-source models**

A browser-based production management workspace for Ethiopian filmmakers. It connects a film's development path from story and screenplay through camera planning, production, sound, post-production, localization, quality review, campaign planning and ETB budgeting.

## Product architecture

The Command Center plus 14 production departments form the 15-department workspace. The AI Film Director is an orchestration layer that compiles project context into specialist prompts; it does not pretend to have generated an AI response.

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
- No authentication, cloud sync, server database or paid service is required.
- Service worker caches the app shell for offline access after the first successful visit.

## Free/open-source tools and models

The app links out to tools; the tools are not bundled into the static site.

| Tool/model | License / status | Intended role |
|---|---|---|
| [Gemma 4 E2B Mobile QAT](https://huggingface.co/google/gemma-4-E2B-it-qat-mobile-transformers) | Apache 2.0; 2.34 GB open weights | Local LLM candidate. The mobile QAT format is not verified as directly executable in this browser app. |
| [Amharic OmniVoice TTS](https://huggingface.co/gheero-Leyu/amharic-omnivoice-tts) | Apache 2.0; ~612 MB | Amharic TTS candidate; pronunciation/runtime still need validation. |
| [MMS Amharic TTS fine-tune](https://huggingface.co/natidotnet/mms-tts-amharic-finetuned) | CC BY 4.0; ~36 MB | Small TTS candidate; attribution is required. Check the upstream card and data terms. |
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

The AI Media Lab offers phone-first cloud generation through two inspected public Hugging Face Gradio Spaces: FLUX.1 Schnell for text-to-image and Wan2.2 TI2V-5B for image-to-video. The browser uses the official @gradio/client JavaScript client. A user may enter a Hugging Face read token; it remains in page memory only and is never stored in localStorage, sessionStorage, or Netlify. Without a token, anonymous access may work with stricter shared limits. Uploaded source images are sent to the selected third-party Space for processing. The original local ComfyUI workflow and Python bridge remain in the source repository as an optional PC/GPU path.

## Android browser and Netlify deployment\n\n- The app is a responsive installable PWA and is built as a static dist/ bundle by npm run build.\n- netlify.toml configures Netlify to run tests, syntax checks and the production bundle before publishing.\n- The Netlify site antenehe-ai-studio currently has team SSO access protection enabled for all deploys; users must be signed in to the authorized Netlify team to open it. This protection is not changed by this feature branch.\n- The browser can generate without a local PC/GPU when the selected Hugging Face Space is running and the account has quota. A free Hugging Face account is documented with about 5 minutes/day of ZeroGPU time; anonymous use is about 2 minutes/day. Limits and Space availability can change. Inference Providers are pay-as-you-go and are not assumed to be free.\n- The token field is memory-only and cleared when the page is reloaded or the user taps Clear token. Use a read-only Hugging Face token, never a write token.\n- The app does not send the studio project database to Hugging Face. Only the prompt and the selected image upload are sent for generation.\n## Current technical limits

- The AI Film Director still generates a context-rich prompt only; text-model inference is not yet wired into the app. Image generation uses FLUX.1 Schnell (Apache-2.0 weights; MIT hosted Space wrapper). Video generation currently uses Wan2.2 TI2V-5B (Apache-2.0 weights) as image-to-video, not text-only video. The selected Spaces were inspected while running, but actual generation from the user's Android browser still requires owner-side acceptance testing.
- Video/image model quality and hardware compatibility have not been tested on the user's devices.
- The QC score is an internal review rubric, not an official Ethiopian film classification, award score or guarantee of festival selection.
- A browser-based media preview is not an NLE. Final editing/rendering should happen in Kdenlive, FFmpeg, Blender or another locally installed tool.
- Amharic TTS model cards are candidates, not proof of natural voice quality. Have an Amharic speaker review pronunciation, dialect and performance before release.

## Local development and tests

Requires Node.js 20+.

```bash
npm test
npm run check
python3 -m http.server 8000
```

Open http://localhost:8000. ES modules and service workers require localhost or HTTPS.

Tests cover the department registry, project migration, Ethiopic Unicode, relational scene/shot validation, Fountain/CSV/SRT/VTT exports, ETB totals, manual QC scoring, readiness, Director prompts and filename handling. Browser/device rendering and model generation require separate human acceptance tests.

## Deployment status

**This branch is not deployed.** GitHub PR #2 remains the review gate. Netlify configuration is prepared, but no production deploy or access-control change has been made. The Netlify site currently requires team SSO. The default branch and its current deployment settings remain unchanged. Before release, run the Android browser smoke test, verify one image and one video output, confirm token clearing, and approve the PR.

## License

The Antenehe AI STUDIO application code is MIT licensed. Third-party models, datasets, tools and generated voices retain their own licenses and attribution requirements; review the upstream license before commercial use.


## AI Media Lab (v0.4.0)

Z-Image-Turbo and Wan2.2 TI2V-5B are Apache-2.0 models. The Studio calls ComfyUI through media-bridge/server.py, which binds to loopback, requires a random session token and exposes a fixed route allowlist. Run Studio at http://127.0.0.1:8000, ComfyUI at http://127.0.0.1:8188, then python3 media-bridge/server.py. Default Wan generation is 832x480, 49 frames at 24fps (about two seconds). Model files are external: Z-Image BF16 about 19.3 GB; Wan2.2 TI2V-5B about 16.9 GB. Free weights do not mean free compute. HTTPS Pages may block an HTTP local bridge; test locally first. Never expose the bridge publicly. A Z-Image hosted Space call succeeded during development, but its image could not be retrieved here for visual inspection; Wan video has not been run end-to-end.
