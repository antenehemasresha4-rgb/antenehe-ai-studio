# Antenehe AI STUDIO — Verified Handoff (Dec 18, 2026)

## Current release state
- Repository: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio
- Product: Professional AI Amharic Movie Making Studio; Amharic-first, free-first, Android/PWA-focused.
- App version: **v0.13.4**.
- Current main code before this acceptance rerun: `6422372a19b4b69af35e5b6cabcb37b24bc77bd2`.
- PR #15 was merged to `refactor/pwa-production-cleanup-v0-12-1`; PR #16 then promoted the release to `main` by squash merge at `627c097fcea29d177a445b2ab750715db89ff223`.
- PR #16: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/pull/16 — merged.
- The project remains the existing Vanilla JS ES-module PWA; no framework migration occurred.

## Architecture and safety guardrails
- Node.js 22, Cloudflare Workers static assets, installable PWA, existing local IndexedDB/localStorage film-project storage.
- Keep film projects and media local-first; no cross-device sync is claimed.
- Do not clear browser storage or reset IndexedDB before a JSON backup and media export are verified.
- No paid API, paid GPU, or paid Hugging Face hardware has been used. Do not enable paid compute without explicit owner approval.
- Never request or expose service-role keys, access tokens, passwords or other secrets in chat or source control.
- Use one Android phone step at a time for unavoidable manual acceptance.
- Do not claim a feature-length film, lip-sync, character continuity or final audio quality without review evidence.

## Features in v0.13.4
- Simplified Amharic-first film workflow, Command Center and 14 production departments.
- AI Movie Creator uses Supabase `studio-generate` + official Gemma 4 E4B Gradio Space for writing, story, screenplay and storyboard tasks.
- Storyboard batch generation targets an explicitly selected saved scene; imported shots are checked for scene identity, unique frame numbers, Amharic visual descriptions, English visual prompt detail and duplicates.
- AI Media Lab integrates FLUX.1 Schnell and Lightricks LTX-2.5 for stills and short video clips.
- Audio Studio integrates OmniVoice Amharic and MOSS-SoundEffect for voice and sound effects.
- Kaggle Film Factory is the off-phone workflow for scene rendering, Amharic voice-over, SRT/subtitle timing and H.264/AAC FFmpeg assembly.
- Final Video Editor imports and arranges local media. When browser H.264/AAC encoding is unavailable it points to the Kaggle/FFmpeg path.
- LTX-2.5 does not provide automatic Amharic lip-sync; spoken Amharic is generated separately in Audio Studio.
- TikTok Growth Center for `@antenehe_` remains local-first and does not publish or schedule content automatically.

## Gradio runtime fix and Supabase state
- Live acceptance found the Gemma integration was sending a positional array to the official Gemma Space `@app.api(name="chat")` function.
- Supabase logs from function version 8 showed Gradio client `handle_payload` receiving an undefined value and the request timing out after 54 seconds. The edge function refunded the guest text quota; the request did not consume the quota.
- Fixed `buildGradioChatArgs()` to send the named object fields in the official Python API signature: `text`, `files`, `history`, `thinking`, `max_new_tokens`, `image_token_budget`, `system_prompt`, `temperature`, `top_p`, `top_k`, `repetition_penalty`.
- Added `GRADIO_REQUEST_TIMEOUT_MS = 65000` so each of the at-most-two generation rounds remains bounded.
- Added regression tests proving the Gemma API payload uses named object fields and continuation history is retained.
- Supabase Edge Function `studio-generate` is now **version 9, ACTIVE**, deployed from the same main source. `verify_jwt=false` is intentional; the function itself checks the request's Supabase session, verifies quotas server-side and never exposes the service-role key.
- A real live text-generation rerun against v9 is the current acceptance step; do not call Gemma generation passed until the live response has been returned and verified.

## Verification completed
- Main CI before the latest handoff/acceptance marker: run `50316918297`, exact head `6422372a19b4b69af35e5b6cabcb37b24bc77bd2` — **SUCCESS**. Unit tests, JS checks, PWA build, responsive browser QA, public API contract checks, Kaggle static validation, Worker dry-runs and packaging passed.
- Live production PWA HTTP check: root, `core.js` and `manifest.json` returned HTTP 200; title and Amharic document language present; `APP_VERSION = 0.13.4`; manifest uses standalone display.
- Cloudflare Worker `antenehe-ai-studio` is deployed on the existing public `workers.dev` hostname. Cloudflare Workers Builds automatically built from main commit `627c097f...` with build outcome success; do not confuse the GitHub manual Wrangler deploy step (which was skipped when its optional token was absent) with the Cloudflare Workers Builds deployment.
- One earlier live LTX-2.5 Space invocation returned a short MP4 (49 frames, 2.04 seconds). This was a model-inference smoke test, not a complete film, and the first output was not independently reviewed.
- The first live Gemma acceptance attempt hit HTTP 503. Supabase logs identified the malformed positional arguments and timeout. The quota refund succeeded.
- A one-time live acceptance workflow is gated by commit message `[live-acceptance]`. It runs a minimal Gemma Amharic prompt, then OmniVoice Amharic speech, then one short LTX-2.5 clip and assembles a short H.264/AAC MP4 using FFmpeg. Artifacts are uploaded for inspection. This test runs only when explicitly triggered by such a main-branch commit, not on every push.

## Remaining acceptance gates
1. Complete the current v9 live acceptance rerun. Check the generated Amharic text, WAV, LTX MP4 and final composed MP4 artifacts.
2. Listen to the WAV and review Amharic pronunciation, accent, prosody and timing with a human fluent speaker.
3. Visually review the generated short scene and assembled MP4; verify audio/video duration and codecs with ffprobe.
4. Execute the Kaggle notebook in a real Kaggle GPU session; static notebook validation is not execution.
5. Test the installed PWA on a real Android device: sign-in, project save/restore, media import, offline shell and actual MP4 export.
6. A full 15-minute/30-minute movie with scene continuity, character consistency, lip-sync and accepted final sound has not been proven.

## Deployment and rollback guardrails
- Public URL: https://antenehe-ai-studio.antenehemasresha4.workers.dev
- Cloudflare Worker name: `antenehe-ai-studio`; preserve the existing Workers Builds integration and workers.dev hostname.
- Current app release deployment is v0.13.4. A new main commit automatically triggers Cloudflare Workers Builds; verify the build result and live served source after each production-relevant change.
- Never switch to Netlify, do not change repository visibility, and do not replace the existing Worker or app architecture.
- Do not merge, deploy paid services, or publish external/social content without explicit owner authorization.