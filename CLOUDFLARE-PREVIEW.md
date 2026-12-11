# Cloudflare Pages — Private Preview

## Purpose
Use Cloudflare Pages as a free Git-connected preview host while the Netlify team has exhausted operational deployment credits. This is a private QA route only, not production release approval.

## GitHub integration
- Provider: GitHub
- Repository: antenehemasresha4-rgb/antenehe-ai-studio (currently public according to GitHub API; change visibility to Private if source confidentiality is required)
- Production branch: cloudflare-production-hold
- Preview branch under test: feature/platinum-film-studio-v1
- Root directory: repository root
- Framework preset: None
- Build command: npm run test && npm run check && npm run build
- Build output directory: dist
- Node.js version: 22

The production branch deliberately builds cloudflare-hold.html only. The complete Studio is available only on the feature branch preview. The Pages Function functions/api/movie-ai.js is routed to /api/movie-ai and returns 404 unless the runtime branch is exactly feature/platinum-film-studio-v1. It also validates the Cloudflare Access JWT using the team domain and Access application audience configured as Preview variables.

## Protect the preview
1. Wait for the Pages project to finish its initial production/hold deployment.
2. Open Settings > General and enable the Access policy for preview deployments.
3. Open Deployments and locate the random-hash preview for feature/platinum-film-studio-v1.
4. Only use that random-hash URL. Do not use or share the default project.pages.dev hostname or branch alias.
5. Test the preview in a signed-out/incognito browser. It must require Cloudflare Access authentication before showing the Studio.

Cloudflare's Preview Access setting protects randomly generated preview URLs, not the default *.pages.dev production hostname or custom domains. The production branch is therefore intentionally a harmless holding page.

## AI proxy

Before using the Movie Creator endpoint, set Preview environment variables in Settings > Variables and Secrets:
- CF_ACCESS_TEAM_DOMAIN = https://<your-team>.cloudflareaccess.com
- CF_ACCESS_AUD = the Audience tag from the corresponding Access application

The endpoint fails closed (403) until both values are correct and the incoming Access JWT signature, issuer, audience and expiry verify. Optional HF_TOKEN can be added as a Preview secret only if required by the Hugging Face Space.
- Netlify deployments continue using /.netlify/functions/movie-ai.
- Pages deployments use /api/movie-ai.
- The Cloudflare handler accepts same-origin POST only, validates the movie task/language/input sizes, applies a 54-second upstream timeout, and never returns or logs tokens.
- Optional HF_TOKEN may be configured as a Cloudflare Pages Preview secret. It is not needed for initial anonymous Space use and must never be committed to Git.
- The AI writing context is sent to the public Gemma Space. Do not send confidential or client-owned content.

## Free plan and limits
Cloudflare Pages Free currently documents up to 500 builds/month and one concurrent build. Preview deployment retention and feature limits can change; verify the current plan page before production use.

Official references:
- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/configuration/preview-deployments/
- https://developers.cloudflare.com/pages/configuration/build-configuration/
- https://developers.cloudflare.com/pages/platform/limits/


## Source repository visibility
GitHub currently reports the source repository visibility as PUBLIC. Cloudflare Access only protects the preview website; it does not make the GitHub repository private. If source confidentiality is required, change the repository to Private in GitHub Settings > General > Danger Zone > Change repository visibility. No visibility change has been made by this workflow.
