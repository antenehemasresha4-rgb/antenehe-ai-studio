> **Legacy preview guide:** This document describes an earlier Access-protected preview configuration. The current public Worker and redeploy steps are documented in [CLOUDFLARE-PUBLIC-DEPLOY-AM.md](CLOUDFLARE-PUBLIC-DEPLOY-AM.md).

# Cloudflare Workers Builds — Private Preview

## Use Workers Builds
Cloudflare currently recommends Workers Builds for new Git-connected web applications. This repository is configured as a Worker with static assets and a protected Movie AI API route.

## Setup wizard values
- Git repository: antenehemasresha4-rgb/antenehe-ai-studio
- Project name: antenehe-ai-studio
- Build command: npm run test && npm run check && npm run build
- Deploy command: npx wrangler deploy
- Preview command: npx wrangler preview
- Enable Preview builds: ON
- Protect with Cloudflare Access: ON
- Root directory: /
- Node.js: 22

Wrangler is pinned to 4.173.1. Worker Previews require 4.135.0 or newer.

## Branch control — do not skip
Production branch must be cloudflare-production-hold. It uses a static-only Worker entrypoint and publishes only the harmless holding page. It cannot serve the Studio or API.
The only branch to preview is feature/platinum-film-studio-v1. It runs npx wrangler preview and serves the complete Studio. Do not deploy this feature branch to production.

If the setup wizard does not show the production branch, open Advanced settings and inspect the branch selector. Do not press Deploy until production branch is confirmed as cloudflare-production-hold. If the wizard has no selector, use Settings > Build > Branch control after creating the project, and change production branch before starting any production build. If the form requires a first deploy, stop and send a screenshot rather than deploying main or feature.

## Preview security
Enable Protect with Cloudflare Access in the setup wizard. Test the Preview in Incognito before sharing it. The Worker endpoint independently validates the Cf-Access-Jwt-Assertion signature, issuer, audience and expiry, so the Movie AI API stays disabled until Access values are configured.

In Preview settings > Variables and Secrets, add:
- CF_ACCESS_TEAM_DOMAIN = https://<your-team>.cloudflareaccess.com
- CF_ACCESS_AUD = the Access application's Audience tag

The feature branch Wrangler file sets APP_MODE=private-preview in previews.vars. Production config sets APP_MODE=production-disabled. Even if the feature worker is accidentally deployed using production configuration, Movie AI returns 404.
Optional HF_TOKEN is not required for the initial public Space call and must never be committed to Git.

## Architecture
- wrangler.jsonc: feature Worker entrypoint, static assets, API routing, production disabled mode, Preview-only app mode.
- src/worker.js: sends /api/movie-ai to protected API; other requests go to env.ASSETS.
- wrangler.hold.jsonc: alternative config for the hold branch.
- src/hold-worker.js: returns 404 for /api/* and serves static assets only.
- functions/api/movie-ai.js: same-origin POST, body/task/language limits, Access JWT verification, upstream timeout, Gemma proxy.
- cloudflare-production-hold: static holding page, no Movie AI API.
- feature/platinum-film-studio-v1: complete Studio Preview.

## GitHub repository visibility
GitHub currently reports the repository as PUBLIC. Cloudflare Access protects the Preview website, not the GitHub source. If source confidentiality is required, change visibility to Private in GitHub Settings > General > Danger Zone. This workflow does not change GitHub repository visibility.

## Verification
CI installs pinned Wrangler, runs application/API/Worker tests, syntax checks, normal build, Wrangler dry runs for both feature and hold configs, and the isolated hold-page build.

Official references:
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/
- https://developers.cloudflare.com/workers/previews/get-started/
- https://developers.cloudflare.com/workers/previews/configuration/
- https://developers.cloudflare.com/workers/static-assets/binding/
