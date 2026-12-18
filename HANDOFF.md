# Antenehe AI STUDIO — Verified Handoff (Dec 18, 2026)

## Current production state
- Repository: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio
- Product: Professional AI Amharic Movie Making Studio; Amharic-first, free-first, Android/PWA-focused.
- App version: **v0.13.4**.
- Latest main commit: `7791d0819eb96ac5a5bd4a31ca0023c2c00103ad`.
- PR #15 merged to `refactor/pwa-production-cleanup-v0-12-1`; PR #16 promoted v0.13.4 to `main` by squash merge at `627c097fcea29d177a445b2ab750715db89ff223`.
- PR #16: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/pull/16 — merged.
- Existing Vanilla JS ES-module PWA architecture remains in place; no framework migration occurred.

## Architecture and safety guardrails
- Node.js 22, Cloudflare Workers static assets, installable PWA, existing local IndexedDB/localStorage film-project storage.
- Keep film projects and media local-first; no cross-device sync is claimed.
- Do not clear browser storage or reset IndexedDB before a JSON backup and media export are verified.
- No paid API, paid GPU or paid Hugging Face hardware has been used. Do not enable paid compute without explicit owner approval.
- Never expose or commit service-role keys, access tokens, passwords or private keys.
- Use one Android phone action at a time for unavoidable manual acceptance.
- Do not claim a feature-length film, lip-sync, character continuity or final audio quality without review evidence.

## Implemented in v0.13.4
- Simplified Amharic-first film workflow, Command Center and 14 production departments.
- AI Movie Creator uses Supabase Edge Function `studio-generate` and official Gemma 4 E4B Gradio Space for writing tasks.
- Storyboard batch generation targets an explicitly selected saved scene; imported shots are checked for scene identity, unique frame numbers, Amharic visual descriptions, English visual prompt detail and duplicates.
- AI Media Lab integrates FLUX.1 Schnell and Lightricks LTX-2.5 for stills and short video clips.
- Audio Studio integrates OmniVoice Amharic and MOSS-SoundEffect.
- Kaggle Film Factory is the off-phone workflow for scene rendering, Amharic voice-over, SRT/subtitle timing and H.264/AAC FFmpeg assembly.
- Final Video Editor imports and arranges local media. When browser H.264/AAC encoding is unavailable it points to the Kaggle/FFmpeg path.
- LTX-2.5 does not provide automatic Amharic lip-sync; spoken Amharic is generated separately in Audio Studio.
- TikTok Growth Center for `@antenehe_` remains local-first and does not publish or schedule content automatically.

## Gemma production runtime fix — Supabase v9
- Live acceptance on Supabase function v8 found that the official Gemma Space declares a generic Gradio `@app.api(name="chat")` endpoint, while Studio sent a positional array.
- Supabase logs showed the Gradio client `handle_payload` TypeError and a 54-second timeout. The guest text quota was refunded.
- Fixed `buildGradioChatArgs()` to send the Python function's named fields as an object: `text`, `files`, `history`, `thinking`, `max_new_tokens`, `image_token_budget`, `system_prompt`, `temperature`, `top_p`, `top_k`, `repetition_penalty`.
- Added `GRADIO_REQUEST_TIMEOUT_MS = 65000` and regression tests for named payload fields and continuation history.
- Supabase Edge Function `studio-generate`: **version 9, ACTIVE**; the deployed files contain the named-object payload builder and 65-second timeout.
- The v9 live test no longer showed the earlier `handle_payload` TypeError. The provider instead rejected the request before GPU execution because of the free ZeroGPU quota (see next section).

## Actual live acceptance results
- Production PWA: **PASS**. The public root, `core.js` and `manifest.json` returned HTTP 200; page title and Amharic document language were present; `APP_VERSION` was 0.13.4 and manifest display was standalone.
- Cloudflare Workers Builds: latest build for main commit `7791d0819eb96ac5a5bd4a31ca0023c2c00103ad` finished with outcome **success**. Cloudflare Worker `antenehe-ai-studio` version **29** is deployed to 100% traffic. Public URL: https://antenehe-ai-studio.antenehemasresha4.workers.dev
- GitHub Actions run `50316918297` for Gemma v9 source: **SUCCESS** for automated tests, JS checks, PWA build, responsive browser QA, provider API contracts, Kaggle static validation, Worker dry-runs and package build.
- One-time live acceptance run `50317330777` successfully performed the production PWA check, then stopped at the Gemma request with HTTP 503. Supabase v9 logs show the exact provider error: `You have exceeded your ZeroGPU quota (180s requested vs. 126s left)`. Supabase restored the guest text quota.
- The Hugging Face account connected to this session is the free (non-PRO) `antenehe` account. No paid hardware was selected. The quota error stated that its daily reset was still approximately 23h52 away at the time of the request.
- Because the acceptance workflow is sequential, OmniVoice TTS, LTX video, and final FFmpeg MP4 assembly did **not** run in the most recent acceptance attempt. Do not mark those stages accepted based on the failed run.
- An earlier independent LTX-2.5 Space inference returned 49 frames / 2.04 seconds. It was only a model smoke test, not a visually/audio-reviewed film output.

## One-time live acceptance workflow
- The live smoke test is gated by a main-branch commit message containing `[live-acceptance]`; it does not spend model quota on every regular push.
- Intended stages: public PWA → one Gemma Amharic concept → one OmniVoice Amharic WAV → one LTX-2.5 short clip → FFmpeg H.264/AAC mux → upload test artifacts.
- The run stopped at Gemma because 180 seconds were requested but only 126 seconds of free ZeroGPU quota remained. It did not consume that request's quota; Supabase quota was refunded.
- A rerun requires enough free Hugging Face ZeroGPU quota or an owner-configured Hugging Face read token kept only in Supabase Edge Function secrets. Never ask the owner to paste a token into chat, and never switch to paid compute.

## Remaining release acceptance gates
1. Rerun live Gemma generation when sufficient free ZeroGPU quota is available; confirm returned text contains substantial Ethiopic-script Amharic.
2. Generate an OmniVoice Amharic WAV, listen to it, and review pronunciation, dialect, prosody and timing with a fluent speaker.
3. Generate and visually review a short LTX clip; assemble it with the Amharic WAV using FFmpeg and verify H.264/AAC streams with ffprobe.
4. Execute the Kaggle Film Factory notebook in a real Kaggle GPU session; static notebook validation is not execution.
5. Test installation, navigation, backup/restore, media import, offline shell and actual export on a real Android device.
6. A complete 15-minute/30-minute film with scene continuity, character consistency, lip-sync and accepted final sound has not been proven.

## Deployment and rollback guardrails
- Existing Worker: `antenehe-ai-studio`; existing `workers.dev` hostname must be preserved.
- Cloudflare Workers Builds is configured to watch `main`; each main push builds/deploys the static PWA. Verify its build result and the currently served source after production-relevant changes.
- GitHub Actions' separate manual Wrangler deploy step may skip if the optional repository secret `CLOUDFLARE_API_TOKEN` is absent; this is distinct from the already-working Cloudflare Workers Builds integration.
- Never switch to Netlify, do not change repository visibility, and do not replace the existing Worker or app architecture.
- Do not pay for GPU/API services, merge unreviewed code, or publish external/social content without explicit owner authorization.