# Antenehe AI STUDIO — Verified Handoff (Dec 18, 2026)

## Current release state
- Repository: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio
- Product: Professional AI Amharic Movie Making Studio; Amharic-first, free-first, Android/PWA-focused.
- App version: **v0.13.5**.
- Main application-code revision: `0ddce219b2d4e09a501f98ac19374194075daece`.
- PR #15 was merged into `refactor/pwa-production-cleanup-v0-12-1`; PR #16 promoted the v0.13.4 release to `main` by squash merge at `627c097fcea29d177a445b2ab750715db89ff223`.
- PR #16: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/pull/16 — merged.
- Existing Vanilla JavaScript ES-module PWA architecture remains in place; no framework migration occurred.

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
- AI Movie Creator uses Supabase Edge Function `studio-generate` and the official Gemma 4 E4B Gradio Space for writing tasks.
- Storyboard batch generation targets an explicitly selected saved scene; imported shots are checked for scene identity, unique frame numbers, Amharic visual descriptions, English visual prompt detail and duplicates.
- AI Media Lab integrates FLUX.1 Schnell and Lightricks LTX-2.5 for stills and short video clips.
- Audio Studio integrates OmniVoice Amharic and MOSS-SoundEffect.
- Kaggle Film Factory is the off-phone workflow for scene rendering, Amharic voice-over, SRT/subtitle timing and H.264/AAC FFmpeg assembly.
- Final Video Editor imports and arranges local media. When browser H.264/AAC encoding is unavailable it points to the Kaggle/FFmpeg path.
- LTX-2.5 does not provide automatic Amharic lip-sync; spoken Amharic is generated separately in Audio Studio.
- TikTok Growth Center for `@antenehe_` remains local-first and does not publish or schedule content automatically.

## Gemma production runtime fix — Supabase v11
- Live acceptance on function v8 found that the official Gemma Space declares a Gradio `@app.api(name="chat")` endpoint while Studio sent a positional array.
- Supabase logs showed the Gradio client `handle_payload` TypeError and a 54-second timeout. The guest text quota was refunded.
- Fixed `buildGradioChatArgs()` to send the Python function's named fields as an object: `text`, `files`, `history`, `thinking`, `max_new_tokens`, `image_token_budget`, `system_prompt`, `temperature`, `top_p`, `top_k`, `repetition_penalty`.
- Added `GRADIO_REQUEST_TIMEOUT_MS = 65000` and regression tests for named payload fields and continuation history.
- A v9 live request then reached the provider but was rejected because the free ZeroGPU quota was too low. No `handle_payload` TypeError appeared in that v9 log.
- Added `classifyGradioProviderFailure()` and unit tests to distinguish `zerogpu_quota_exhausted`, provider timeout and general provider-unavailable errors.
- Supabase Edge Function `studio-generate`: **version 10, ACTIVE**. The live deployed file set includes the named-object argument builder, 65-second timeout and quota-specific error classification. `verify_jwt=false` remains the configured Edge Runtime setting; request authentication and server-side quota checks live in the function code.

## Verification completed
- GitHub Actions run **50318389717** for application-code revision `0ddce219b2d4e09a501f98ac19374194075daece`: **SUCCESS**. Unit tests: **183/183 passed**. JavaScript syntax checks, PWA build, responsive browser QA, public AI provider API contract checks, Kaggle notebook static validation, Worker dry-runs and packaging passed.
- The run's one-time live Amharic acceptance step was intentionally **skipped** because this commit did not contain the explicit `[live-acceptance]` marker. This green CI run therefore does not prove real Gemma/TTS/video inference.
- The separate GitHub Actions Wrangler production deploy step was **skipped**, not failed, because the optional repository secret `CLOUDFLARE_API_TOKEN` was absent. This is separate from the already-configured Cloudflare Workers Builds connection.
- Cloudflare Workers Builds automatically built and deployed main revision `0ddce219b2d4e09a501f98ac19374194075daece`; build UUID `c31e8b1a-80c9-4a7d-91cf-f44450ac5e22`, outcome **success**. Cloudflare Worker `antenehe-ai-studio` version **31** is on **100% traffic**.
- Live public URL: https://antenehe-ai-studio.antenehemasresha4.workers.dev. HTTP retrieval confirmed the Studio title, Amharic document language, app version `0.13.4` in `core.js`, and the standalone PWA manifest.
- One-time live acceptance run **50317330777** failed at the Gemma stage after the public PWA test passed. Supabase v9 logs gave the exact error: `You have exceeded your ZeroGPU quota (180s requested vs. 126s left)`. Supabase restored the guest text quota. This is a provider free-quota blocker, not evidence of a passing Gemma generation.
- The connected Hugging Face account is the free, non-PRO `antenehe` account. No paid hardware was selected. The quota error stated the daily reset was still approximately 23h52 away at the time of the request.
- Because the live acceptance workflow is sequential, OmniVoice TTS, LTX video and final FFmpeg MP4 assembly did **not** run in the latest live acceptance attempt.
- An earlier independent LTX-2.5 Space invocation returned 49 frames / 2.04 seconds. It was a short model smoke test only; the output was not downloaded and visually/audio-reviewed.

## One-time live acceptance workflow
- Live smoke test is gated by a main-branch commit message containing `[live-acceptance]`; normal pushes do not spend model quota.
- Intended stages: public PWA → one Gemma Amharic concept → one OmniVoice Amharic WAV → one LTX-2.5 short clip → FFmpeg H.264/AAC mux → upload test artifacts.
- The latest live test was blocked at Gemma because the provider required 180 seconds while only 126 seconds of free ZeroGPU quota remained. Supabase restored the Studio quota; the request did not generate text.
- Do not retry until the daily free quota has reset or an owner-configured Hugging Face read token is securely stored only in Supabase Edge Function secrets. Never ask the owner to paste a token into chat, and never switch to paid compute.

## Remaining release acceptance gates
1. Rerun live Gemma generation when enough free ZeroGPU quota is available; verify a substantial Ethiopic-script Amharic response.
2. Generate an OmniVoice Amharic WAV, listen to it, and review pronunciation, dialect, prosody and timing with a fluent speaker.
3. Generate and visually review a short LTX clip; assemble it with the Amharic WAV using FFmpeg and verify H.264/AAC streams with ffprobe.
4. Execute the Kaggle Film Factory notebook in a real Kaggle GPU session; static notebook validation is not GPU execution.
5. Test PWA installation, navigation, backup/restore, media import, offline shell and actual export on a real Android device.
6. A complete 15-minute/30-minute film with scene continuity, character consistency, lip-sync and accepted final sound has not been proven.

## Deployment and rollback guardrails
- Existing Worker: `antenehe-ai-studio`; preserve its existing `workers.dev` hostname.
- Cloudflare Workers Builds watches `main` and currently deploys successful main builds. Verify the build result and current public assets after production-relevant changes.
- The optional GitHub Actions manual Wrangler deploy requires a least-privilege `CLOUDFLARE_API_TOKEN` repository secret. Do not confuse a skipped manual step with the separate successful Cloudflare Workers Builds deployment.
- Never switch to Netlify, change repository visibility, or replace the existing Worker/app architecture.
- Do not pay for GPU/API services, merge unreviewed code, or publish external/social content without explicit owner authorization.

## Shared free Hugging Face token support — v0.13.5
- The existing Advanced connection token input in AI Media Lab is now the shared read-only token source for Movie Creator, Audio Studio and Media Lab.
- Input updates only a module-level in-memory value in the open browser tab. It is not written to localStorage, IndexedDB, project JSON or the Studio database.
- Movie Creator requests include the caller's token only in that one HTTPS request. Supabase resolves the request token first, otherwise falls back to the optional server-side `HF_TOKEN` secret. It forwards the selected token to the official Gemma Space via `Client.connect`; token values are never returned or logged.
- Users should create a Hugging Face read-only access token, enter it under AI Media Lab → Advanced connection, and click Connect & verify once before using AI Movie Creator. The same tab-memory token is reused by Audio Studio and Media Lab.
- Hugging Face currently documents 2 minutes/day for unauthenticated ZeroGPU use and 5 minutes/day for Free authenticated accounts. This is provider quota, not unlimited usage; each model reservation may exceed the caller's remaining GPU seconds.
- One-time CI live acceptance can optionally use a repository secret named `HF_TOKEN`. Without it, the workflow records a clear blocked status and skips all inference to avoid consuming anonymous shared quota. A quota rejection is recorded as a warning instead of failing unrelated static validation. No paid hardware is enabled.

## Latest acceptance scope
- App code and PWA release candidate: v0.13.5. v0.13.4 was already live; Workers Builds will redeploy this patch from `main` after CI/build success.
- Real Gemma writing, Amharic TTS and final MP4 acceptance remain unproven until an authenticated live request completes and the generated artifacts are reviewed.
