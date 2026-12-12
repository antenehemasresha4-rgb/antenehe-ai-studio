# Antenehe AI STUDIO — Handoff (Dec 12, 2026)

Owner: Android phone user, Amharic-first, free-first.
Repository: https://github.com/antenehemasresha4-rgb/antenehe-ai-studio
Working branch: `feature/platinum-film-studio-v1`; starting HEAD: `60aceac4507ad19753c874155fc23fe36e3800ec`.
PR #2 remains DRAFT and unmerged. Never merge it without explicit owner approval.

## Guardrails
- Continue the Vanilla JS ES-module project; do not migrate frameworks or replace the project.
- Preserve IndexedDB schema v5 and stores `projects`, `mediaAssets`, and key `current-project`.
- Never expose or commit tokens, use paid APIs, change repository visibility, or enable the Gemma API publicly.
- Production Movie AI mode remains `APP_MODE=production-disabled`; private Preview requires Cloudflare Access JWT verification.
- Back up project JSON before any browser storage reset. Never ask the owner to clear site data before backup.
- Give the owner one Android phone action at a time. Do not claim generation, deployment, or phone compatibility without direct evidence.

## Verified baseline
- The v0.8.0 source was obtained from the successful GitHub Actions artifact for the starting branch.
- Existing CI at the starting HEAD passed: Platinum Studio CI and PR validation.
- Local tests, syntax checks, static build, and both notebook validators passed on the reconstructed v0.9.0 patch.
- Kaggle GPU inference, real Android MP4 export, and Cloudflare live deployment remain unverified until tested.

## v0.9.0 additions
- Professional Amharic Movie Studio branding and Kaggle bridge in Settings and Media Lab.
- Kaggle Media Lab notebook: FLUX.1-schnell NF4 with SDXL-Turbo fallback, then LTX-Video image-to-video.
- Cloudflare Access team-domain normalization; production API remains disabled.
- A self-contained HTML bundler for offline-friendly distribution.
- Tests for the new Access-domain behavior, Kaggle panel placement, and release version.

## Current limitations
- Kaggle is batch generation; prompts should be English for image/video model reliability.
- First GPU run is a compatibility test; LTX/FLUX memory and version compatibility are not proven.
- No character identity consistency across generated clips is guaranteed.
- A 30-minute film is not proven feasible under free GPU quotas. Measure real seconds of output per GPU-hour first.
- Project records live in the phone browser; JSON backup does not include original media blobs unless separately exported.

## Next release gates
1. Confirm GitHub Actions for the updated branch and version 0.9.0 artifact.
2. Add and test original Amharic sample-film data without overwriting existing projects.
3. Complete responsive/PWA acceptance and real-device checks.
4. Configure Cloudflare Workers Builds with the owner; test the real production URL and keep the API disabled.
5. Guide Android backup, Kaggle ZIP, short MP4 export, then Kaggle GPU test.
6. Update documentation and request explicit approval before PR #2 merge.
