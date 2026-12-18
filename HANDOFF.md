# Antenehe AI STUDIO — Verified Handoff (Dec 18, 2026)

## Current production state
- Repository: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio
- Product: Professional AI Amharic Movie Making Studio; Amharic-first, free-first, Android/PWA-focused.
- Application version: **v0.13.5**.
- Verified v0.13.5 application-code revision: `6e9024982f2f43e0f07c59bc8ca8ef1933ca5078` (subsequent handoff-only updates do not change the app bundle).
- PR #16 promoted v0.13.4 to `main`; the current v0.13.5 fixes are subsequent direct commits on `main`.
- Existing Vanilla JavaScript ES-module PWA architecture is preserved. No framework migration occurred.

## Verified production deployment
- Public PWA: https://antenehe-ai-studio.antenehemasresha4.workers.dev
- Production root responds; HTML document language is Amharic (`lang="am"`).
- Public `core.js` returns `APP_VERSION = "0.13.5"`.
- Public `manifest.json` defines `display: "standalone"` and install identity for Android/iOS/desktop.
- Cloudflare Workers Builds built current main commit `6e9024982f2f43e0f07c59bc8ca8ef1933ca5078` successfully; build UUID `fb278e82-1cca-4db2-8cc7-bacfc697a1dd`.
- Cloudflare active deployment ID: `61ad7b58-a932-404e-a616-56bce97cf5b9`; deployed Worker version UUID `a6bee1fc-aeab-4d58-9947-75fb481382d4` serves **100% traffic**. Existing Worker name and workers.dev hostname are unchanged.
- GitHub Actions' separate Wrangler direct-deploy step can skip when `CLOUDFLARE_API_TOKEN` is absent; the independently connected Cloudflare Workers Builds deployment above is the verified production delivery path.

## Latest CI
- GitHub Actions run **50321734040**, exact current main HEAD `6e9024982f2f43e0f07c59bc8ca8ef1933ca5078`: **SUCCESS**.
- Unit tests: **186/186 passed**, 0 failed.
- JavaScript syntax checks, PWA build, responsive browser QA, public provider API contracts, Kaggle notebook static validation, Cloudflare Worker dry-runs and release packaging passed.
- One-time live AI acceptance step was **SKIPPED**, because this run's commit did not contain the explicit `[live-acceptance]` marker. This green CI therefore proves application/static checks, not model inference.

## Supabase Gemma function
- Supabase project: `bcwctlmhxjclftpgpelf`.
- Edge Function `studio-generate`: **version 11, ACTIVE**.
- Function uses the official Gemma 4 E4B Gradio `/chat` API and sends named parameters (not a positional array).
- `GRADIO_REQUEST_TIMEOUT_MS = 65000`; automatic continuation remains bounded to two rounds.
- Function accepts an optional request-scoped Hugging Face read-only token, otherwise falls back to an optional server-side `HF_TOKEN` secret. It forwards the token only to the Gradio `Client.connect` call; it is not logged, returned, persisted to Studio tables or included in project backups.
- `verify_jwt=false` is the Supabase Edge Runtime setting. The function itself validates the Supabase bearer session where present, enforces server-side quotas, refunds failed/incomplete generation and validates body input.
- Quota and provider errors are distinguished; a free ZeroGPU refusal refunds the Studio usage reservation and returns an explicit provider-quota error.

## Free Hugging Face token workflow (v0.13.5)
- The existing AI Media Lab → **Advanced connection** read-only Hugging Face token field is now shared with Movie Creator, Audio Studio and Media Lab in the current browser tab.
- Typing or connecting updates a module-level in-memory value only. The token is not saved to localStorage, IndexedDB, project JSON or the Studio database.
- Movie Creator sends the token in its HTTPS request to the Supabase function; the function forwards it to Hugging Face. Audio/Media clients use the same token for their own Gradio connections.
- Recommended user action to enable personal free quota: create a Hugging Face **read** token (not write/admin), open the public Studio, go to AI Media Lab → Advanced connection, enter it, and click **Connect & verify**. Do not paste it into ChatGPT or GitHub source.
- Hugging Face Free ZeroGPU quota is limited (documented as 5 minutes/day for an authenticated Free account; anonymous usage is lower). This is not unlimited inference, and each model's GPU reservation can exceed remaining seconds.
- The connected Hugging Face account available to the plugin was a free, non-PRO account. No paid hardware or paid inference was used.

## Actual model acceptance status — NOT YET PASSED
- Live acceptance run **50317330777** reached the deployed Gemma function but returned HTTP 503. Supabase logs showed: `You have exceeded your ZeroGPU quota (180s requested vs. 126s left)`. The Studio quota was refunded; no Amharic output was generated.
- The earlier v8 failure (Gradio `handle_payload` TypeError and 54-second timeout) was traced to positional arguments and fixed by named-object Gradio arguments.
- Subsequent CI checks passed, but live model inference was deliberately skipped to avoid burning shared anonymous quota. No successful live Gemma Amharic writing result has yet been accepted.
- OmniVoice Amharic TTS and LTX video were not executed in the latest sequential acceptance run. No final FFmpeg H.264/AAC Amharic MP4 was created in that run.
- An earlier standalone LTX-2.5 Space call returned a short 49-frame / 2.04-second MP4, but it was not downloaded and visually/audio-reviewed. It is not an accepted final film.
- No 15-minute or 30-minute film has been proven. Character continuity, speech quality, lip-sync, scene transitions and final sound still require real output review.

## One-time live acceptance workflow
- A one-time main-branch CI step is gated by a commit message containing `[live-acceptance]`; ordinary pushes do not call models.
- It first verifies production PWA, then (only when the optional GitHub Actions repository secret `HF_TOKEN` exists) makes one Gemma Amharic request, one OmniVoice Amharic TTS request, one LTX short clip request and an FFmpeg/ffprobe mux test.
- Without `HF_TOKEN`, it writes a blocked acceptance artifact and skips inference. A recognized free ZeroGPU quota refusal also records a blocked status/warning; it does not falsely claim a pass. Other model/runtime errors remain failures.
- No repository secret has been configured or read by this task. Users should never paste a token into chat. Use the existing in-app read-only token field instead.

## Remaining acceptance gates
1. In the deployed Studio, enter a personal read-only HF token under AI Media Lab → Advanced connection → Connect & verify. This is needed to make a live Gemma request with the account's remaining free quota.
2. Generate a short Amharic concept in Movie Creator and inspect the Ethiopic text for completeness and language quality.
3. Generate an OmniVoice Amharic WAV, listen to it and have a fluent speaker review pronunciation, accent, prosody and timing.
4. Generate a short LTX clip, visually review it, mux with the Amharic voice using FFmpeg, and verify H.264/AAC streams with ffprobe.
5. Execute the Kaggle Film Factory notebook in an actual Kaggle GPU session. Static notebook validation is not model execution.
6. Test installation, navigation, backup/restore, media import, offline shell and actual export on a real Android device.
7. Only then accept a complete film workflow. A feature-length film with scene continuity, character consistency and lip-sync is not yet proven.

## Safety and deployment guardrails
- Do not clear browser storage or reset IndexedDB until a project JSON backup (and original media export where applicable) is verified.
- No paid APIs, paid GPU, paid Hugging Face hardware, or spending without explicit approval.
- Never expose or commit service-role keys, HF tokens, session tokens, passwords or private keys.
- Preserve the current Cloudflare Worker, hostname, Workers Builds integration, GitHub repository and app architecture.
- Do not switch to Netlify, change repository visibility, or publish external/social content without explicit authorization.
- Keep this handoff aligned to verified evidence; do not mark model generation or a final movie complete until actual outputs have been generated and reviewed.
