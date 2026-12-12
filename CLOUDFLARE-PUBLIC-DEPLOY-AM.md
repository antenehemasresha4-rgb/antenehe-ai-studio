# Cloudflare public deployment — Antenehe AI STUDIO

The app has passed the GitHub CI suite on branch feature/supabase-public-access. This workflow publishes the hosted, online-first Studio to the account's existing workers.dev subdomain. It does not use Netlify credits, a paid AI API, or a paid domain.

## One-time Cloudflare setup

The connected Cloudflare OAuth permission cannot create API tokens. Do not paste a token into chat or commit it to the repository.

1. In Cloudflare Dashboard, create the Worker named antenehe-ai-studio without enabling its workers.dev address yet. This reserves the Worker so the deployment token can be scoped to that one Worker.
2. In My Profile → API Tokens, create a custom token. Grant Workers → Editor for the single antenehe-ai-studio Worker only. Do not grant account-wide Admin, Zone DNS, KV, R2, or Routes permissions. The worker is deployed on its existing workers.dev subdomain and does not need a custom domain or zone route.
3. In the GitHub repository Settings → Secrets and variables → Actions, add a repository secret named CLOUDFLARE_API_TOKEN with the token value. Never put the value in source code or a public issue.
4. Do not send the token in chat. After the CLOUDFLARE_API_TOKEN secret has been saved, notify me. The next push to feature/supabase-public-access triggers the deployment workflow automatically; I can create that trigger commit without changing the production branch.

The workflow runs tests, syntax checks, creates the static asset bundle, checks the model-provider API contracts without generating anything, then deploys the Worker. It uses the existing Workers account and workers.dev subdomain. If the secret is absent, the deployment job deliberately skips the deploy step.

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
