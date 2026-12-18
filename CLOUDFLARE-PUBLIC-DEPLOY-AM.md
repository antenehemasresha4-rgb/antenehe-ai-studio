# Cloudflare public deployment — Antenehe AI STUDIO

## Current architecture

- Public URL: https://antenehe-ai-studio.antenehemasresha4.workers.dev/
- Existing Worker name and workers.dev hostname: `antenehe-ai-studio`.
- Production uses the Cloudflare Workers **Static Assets** architecture in `wrangler.jsonc`.
- `npm run build` creates `dist/`; `src/worker.js` serves the `ASSETS` binding and returns a safe 404 for `/api/*`.
- The obsolete GitHub-source proxy configuration and source file have been removed. Do not deploy a proxy Worker in their place.

## Release workflow

1. Feature branches and pull requests run validation only.
2. The workflow runs `npm test`, `npm run check`, `npm run build`, responsive browser QA, provider API-contract checks, Kaggle notebook validation and Wrangler dry-runs.
3. The production deployment step is restricted to `refs/heads/main`, after validation succeeds.
4. It runs `npx wrangler deploy --config wrangler.jsonc`, using the exact Static Assets configuration already used by the current production Worker.
5. If `CLOUDFLARE_API_TOKEN` is absent, the step skips and leaves the current Worker unchanged.

The workflow does not merge a pull request. The owner must decide when a release is promoted to `main`.

## Cloudflare permissions

If the GitHub Actions secret is not already configured, create a narrowly scoped Cloudflare API token with Workers Scripts write permission for the existing Worker only, then store it as the repository Actions secret `CLOUDFLARE_API_TOKEN`. Do not paste tokens into chat, commit them, or grant account-wide Admin/DNS permissions.

## What this deployment does not prove

A successful Worker deployment proves the PWA shell and static assets are available. It does not prove live Hugging Face inference, Amharic TTS quality, full-film composition, lip-sync, Kaggle GPU execution or Android MP4 export. Those require separate acceptance tests.

No paid services, custom domains, DNS changes, or repository visibility changes are required for the existing workers.dev deployment.
