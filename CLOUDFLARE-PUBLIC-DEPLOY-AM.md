# Cloudflare public deployment — Antenehe AI STUDIO

The app has passed the GitHub CI suite on branch feature/supabase-public-access. This workflow publishes the hosted, online-first Studio to the account's existing workers.dev subdomain. It does not use Netlify credits, a paid AI API, or a paid domain.

## One-time Cloudflare setup

The `antenehe-ai-studio` Worker and its `workers.dev` hostname already exist. Reuse that Worker; do not create a duplicate or change its hostname. The connected Cloudflare OAuth permission cannot create API tokens. Do not paste a token into chat or commit it to the repository.

1. In Cloudflare Dashboard, confirm the existing `antenehe-ai-studio` Worker is present. Keep its current `workers.dev` hostname; no custom domain or zone route is needed.
2. Only if the GitHub Actions secret is not already configured, create a custom token in My Profile → API Tokens. Grant Workers → Editor for the single `antenehe-ai-studio` Worker only. Do not grant account-wide Admin, Zone DNS, KV, R2, or Routes permissions.
3. Only if not already saved, add the token as the GitHub repository secret `CLOUDFLARE_API_TOKEN` under Settings → Secrets and variables → Actions. Never paste it into chat, source code, or a public issue.
4. **Production deployment runs only after a commit reaches `main`**, and only after the entire CI validation job passes. Feature-branch pushes and pull-request runs do not deploy. The manual `workflow_dispatch` path also deploys only when run against `main`. The owner must review and approve any promotion/merge to `main`; this setup does not merge or deploy a release.

The workflow runs tests, syntax checks, builds the static asset bundle, checks model-provider API contracts without generating media, pins the Worker source and cache to the exact `main` commit, then deploys the Worker. If `CLOUDFLARE_API_TOKEN` is absent, the deploy step deliberately skips and leaves the currently deployed Worker unchanged.

## Public URL

After a successful deployment, the app is available at:

https://antenehe-ai-studio.antenehemasresha4.workers.dev

Enable the Worker's workers.dev subdomain after the first deployment if the dashboard kept it disabled. Do not attach a custom domain or configure DNS for this first release.

## What is and is not included

- Public visitors: local editor and project tools, plus one app-metered daily attempt per AI feature.
- Verified members: Text 5 successful responses/day, Image 2 attempts/day, Video 1 attempt/day, Voice 3 attempts/day, Sound FX 3 attempts/day.
- Owner: no app-level usage cap after the allowlisted email is registered and verified.
- Project JSON and media remain local to the browser; this integration does not yet synchronize projects across devices.
- Image, video, voice and sound generation use public Hugging Face Spaces. The Studio meters calls made through its UI, but cannot prevent direct use of those public Spaces outside the app. Provider-side GPU queues, throttles and availability still apply.
- The final video editor uses browser codecs and device memory; long-form rendering is still limited by Android hardware.

The Edge Function studio-generate routes Movie Creator text requests through Supabase. The studio-quota endpoint meters anonymous usage using a keyed IP hash; raw IP addresses are not stored.
