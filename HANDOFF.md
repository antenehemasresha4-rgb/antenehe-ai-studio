# Antenehe AI STUDIO — Verified Handoff (Dec 18, 2026)

## Current working state
- Repository: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio
- Product: Professional AI Amharic Movie Making Studio; Amharic-first, free-first, Android/PWA-focused.
- Current release candidate: **v0.13.4**.
- Active working branch: `ux/simple-film-workflow-v0-13-0`.
- Latest application-code fix commit: `59c1dddd03c7800e9c9d384dd8fd61db9d4157ec`. The branch also contains a follow-up handoff-only documentation commit; use the live GitHub branch ref for the exact current HEAD.
- PR #15: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/pull/15 — **OPEN, DRAFT, UNMERGED**; base is `refactor/pwa-production-cleanup-v0-12-1`.
- Repository default branch `main` was not changed in this work. Do not merge, retarget, publish, or promote the release without explicit owner approval.

## Architecture and data guardrails
- Continue the existing Vanilla JavaScript ES-module application; do not migrate frameworks or replace the project.
- Node.js 22; Cloudflare Workers + static assets; installable PWA; existing IndexedDB/localStorage project persistence.
- Project and media data are local to the browser/device unless an explicit feature says otherwise. Do not describe the PWA as an Android APK or claim cross-device sync.
- Never expose, request in chat, or commit tokens, passwords, or private keys. No paid APIs or spend without approval.
- Never clear browser storage or reset IndexedDB without first exporting and verifying a JSON project backup. Original media blobs may need separate export.
- Give the owner one Android phone action at a time when manual steps are unavoidable.
- Never claim live generation, phone compatibility, deployment, or production readiness without direct evidence.

## Implemented in v0.13.4 release candidate
- Simplified Amharic-first film workflow and responsive installable PWA.
- AI Movie Creator uses the configured Supabase Edge Function and official Gemma 4 E4B Gradio API for writing tasks.
- Storyboard batch generation targets an explicitly selected existing scene; imported shots are checked for scene identity, distinct frame numbers, Amharic visual descriptions, English generation prompt quality and duplicates.
- AI Media Lab integrates FLUX.1 Schnell and the inspected official Lightricks LTX-2.5 Gradio flow.
- Audio Studio integrates OmniVoice Amharic and MOSS-SoundEffect.
- Kaggle Film Factory prepares scene renders, Amharic voice-over, SRT/subtitles and H.264/AAC MP4 assembly using FFmpeg.
- Final Video Editor imports and arranges local media and provides a Kaggle/FFmpeg fallback when browser H.264/AAC encoding is unavailable.
- TikTok Growth Center for `@antenehe_` remains local-first; it does not publish, schedule, or change social posts automatically.

## Latest verified code and CI
- Original release-candidate head `085a0a0876e4ce05e6082e9aebd3d5d6330b223b` had a successful PR CI run (50153021629).
- Fixed a production-trigger defect: CI's deployment job was gated to `main`, but `main` was missing from the push trigger branch list.
- Added a regression test asserting main pushes trigger validation, and corrected the Cloudflare public deployment guide to describe the existing Worker and guarded main-only deployment.
- Fix commit: `59c1dddd03c7800e9c9d384dd8fd61db9d4157ec` (three files: `.github/workflows/ci.yml`, `tests/deployment-workflow.test.mjs`, `CLOUDFLARE-PUBLIC-DEPLOY-AM.md`).
- GitHub Actions run 50309056220 on that exact HEAD: **SUCCESS**. All validation steps passed; the production deploy step was **SKIPPED**, as expected for a feature branch.
- Local verification on the same source: **173/173 tests passed**, JavaScript checks passed, PWA build passed, Kaggle notebook validation passed.
- The CI run packages the complete Studio source and built application as a versioned artifact. Provider API checks are contract checks; they do not mean all models were run.

## Cloudflare deployment truth (Dec 18 check)
- Existing Worker: `antenehe-ai-studio`.
- Existing public hostname: https://antenehe-ai-studio.antenehemasresha4.workers.dev
- Preview hostname currently enabled: https://f10bb85d-antenehe-ai-studio.antenehemasresha4.workers.dev
- The current 100%-traffic Worker deployment is version **24**, created Dec 16, 2026. Its annotation points to source commit `6377cf15de31ee49465d463c451a1b5403053ab9`, PR #10 — not the newer PR #15 / v0.13.4 source.
- Therefore v0.13.4 has passed feature-branch CI but is **not confirmed deployed** to the public Worker. The deployment step correctly skipped on feature branch. Do not claim the live URL serves v0.13.4.
- Cloudflare logs and traces are enabled. No deployment or Worker configuration was mutated in this work.

## Remaining release/acceptance blockers
1. Test installation, navigation, backup/restore, media import, and editor behavior on a real Android phone.
2. Test the exact browser's WebCodecs/H.264/AAC support; CI did not have a usable H.264/AAC profile and used the fallback path.
3. Execute the Kaggle notebook in an actual GPU session; static notebook validation is not GPU execution.
4. Generate real Amharic OmniVoice speech, listen to it, and review pronunciation, emotion, timing, and audio quality.
5. Generate and visually/audio-review representative scene clips and the final MP4. No complete 15-minute or 30-minute film has been proven.
6. Recheck Hugging Face queues, free quotas and current model licenses before any production/commercial use. LTX-2.5 is under the LTX-2.x Community License, not Apache-2.0; review the license obligations.

## Safe next actions
- Continue from branch `ux/simple-film-workflow-v0-13-0`, HEAD `59c1dddd03c7800e9c9d384dd8fd61db9d4157ec`.
- Keep PR #15 Draft until real-device, media, audio and GPU acceptance gates are recorded.
- Do not merge PR #15 to its current base or to `main`, deploy production, publish TikTok content, or change repository visibility without explicit owner approval.
- Keep the production text-generation/API surface private or disabled until its current server-side auth, quota, and deployment configuration have been separately reviewed.
