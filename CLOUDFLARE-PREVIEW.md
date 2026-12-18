# Archived Cloudflare preview instructions

This file documents the retired v0.8/v0.9 Cloudflare Pages + Access preview design. It is not the current hosting or preview procedure.

**Do not follow the old Pages project, Access JWT, `APP_MODE`, or `/api/movie-ai` instructions in historical notes.**

The current app is a Cloudflare Workers Static Assets PWA:
- Worker config: `wrangler.jsonc`
- Worker entry: `src/worker.js`
- Built assets: `dist/`
- Public host: https://antenehe-ai-studio.antenehemasresha4.workers.dev/

See [CLOUDFLARE-PUBLIC-DEPLOY-AM.md](CLOUDFLARE-PUBLIC-DEPLOY-AM.md) for the current deployment design. Pull-request preview URLs are supplied by the active Cloudflare preview integration; they are not created by the archived Pages workflow.
