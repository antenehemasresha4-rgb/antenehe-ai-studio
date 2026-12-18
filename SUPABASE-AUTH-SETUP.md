# Supabase account and public-access setup

This branch adds account access and server-controlled AI quotas without moving film project data off the user's device.

## Current public hosting
- Public URL: https://antenehe-ai-studio.antenehemasresha4.workers.dev/
- Hosting is online-first on the existing Cloudflare Worker. Offline/PWA behavior is optional and is not required for the studio to operate.
- The public Worker uses `src/worker.js` and `wrangler.jsonc` to serve the built `dist/` Static Assets bundle through the `ASSETS` binding. It does not contain Supabase service-role credentials or AI provider secrets.
- GitHub's automatic Cloudflare deploy workflow requires a repository Actions secret named `CLOUDFLARE_API_TOKEN` with Worker Scripts write permission. The production Worker remains unchanged while this branch is under review. The current CI workflow deploys the same Static Assets configuration only from main after validation and skips safely if the CLOUDFLARE_API_TOKEN secret is absent. Do not paste API tokens into chat or commit them to Git.

## Supabase project
- Project ID: `bcwctlmhxjclftpgpelf`
- The browser uses only the publishable key embedded in `studio-auth.js`.
- The Supabase service-role key is never included in browser code or Git.
- `studio-generate` and `studio-quota` are Supabase Edge Functions. They disable gateway JWT verification only because they verify member tokens themselves and apply IP-hash quotas to anonymous guest requests; requests still require the project's publishable API key.

## Verified live function versions and compatibility
- Last checked 2026-12-18: `studio-generate` is ACTIVE v12 and `studio-quota` is ACTIVE v6.
- The current production browser shell (v0.13.5) sends quota-consume requests as `{ feature }`. The deployed v5 quota function requires an explicit `action`, so media quota reservations can fail until the compatible Edge Function update is deployed.
- The v0.14.3 branch fixes this safely: the browser sends explicit `action`; the new quota function also accepts the old `{ feature }` shape as a consume-only compatibility path, rejects unknown explicit actions, enforces a 2 KB UTF-8 body limit, and pins `@supabase/supabase-js@2.120.0`.
- Both branch Edge Function updates are deployed and verified active: `studio-quota` v6 and `studio-generate` v12. Quota v6 preserves the legacy consume request used by the production v0.13.5 shell while supporting explicit actions in v0.14.3.
- The legacy `auth.uid()` quota RPC permissions migration has already been applied to the live database; the old RPCs are no longer executable by `anon`, `authenticated` or `service_role`. Current quota RPCs remain service-role-only.

## Security audit notes (2026-12-18)
- Supabase Security Advisor reports leaked-password protection is disabled. This is an Auth hardening setting and remains to be enabled in the Supabase Auth dashboard.
- Security Advisor also reports RLS disabled on `private.owner_allowlist` and `private.ai_guest_usage_daily`. A direct PostgreSQL privilege check confirmed the `private` schema has no USAGE for `anon` or `authenticated`, and neither role has SELECT/INSERT on those tables. They are not currently reachable through the public client API, but RLS is still recommended as defense-in-depth.
- RLS was not enabled automatically. Review and approve this SQL after confirming the service-role/security-definer access path:
  ```sql
  alter table private.owner_allowlist enable row level security;
  alter table private.ai_guest_usage_daily enable row level security;
  ```
- The legacy quota RPC revocation migration is applied; current quota RPC execution remains service-role-only.

## Required Auth dashboard settings
Before public sign-up is enabled:
1. In Supabase Dashboard → Authentication → Sign In / Providers, enable Email/password sign-in.
2. Keep email confirmation enabled. Do not disable confirmation.
3. In Authentication → URL Configuration, set the Site URL to:
   `https://antenehe-ai-studio.antenehemasresha4.workers.dev/`
4. Add this exact URL to the Redirect URLs allowlist:
   `https://antenehe-ai-studio.antenehemasresha4.workers.dev/`
5. Send one test sign-up and confirm the redirect returns to the Studio.

## Owner account
The owner's verified email address has been added to the private database owner allowlist. It is deliberately not repeated in this public repository.
1. Open the deployed Studio.
2. Choose Account → Create account.
3. Sign up with the owner email address supplied privately during setup and verify it using the confirmation email.
4. Return to the Studio and sign in. The database trigger assigns the `owner` role only after Supabase reports the email as confirmed.
5. Confirm the Account panel shows Owner.

Never promote an account by editing browser state or by allowing users to update `profiles.role`. Direct table writes are revoked and RLS is enabled.

## Public, member and owner access
- Visitors can use local editing, project planning, prompt building, JSON backup/restore and the Final Video Editor without signing in. Their project data remains in local IndexedDB/localStorage.
- Public guests can use each AI feature once per day through the Studio. Guest quota reservations use a keyed hash of the Supabase gateway IP; the database stores only a SHA-256 digest, not the raw IP address.
- Registered, verified members have daily application limits: Text 5 successful generations; Image 2 attempts; Video 1 attempt; Voice 3 attempts; Sound FX 3 attempts.
- The owner role bypasses these application-level counters. External model providers still enforce their own usage limits, GPU queues and availability.
- Provider-side limits, sleeping Spaces, GPU queues, and availability still apply. Owner access does not make an external model unlimited or guarantee inference.

For image/video/voice/sound calls that currently run directly from the browser to public Hugging Face Spaces, the Studio reserves a quota before the remote request. Failed requests may still consume an attempt. This limits usage through the Studio UI, but it is not a hard provider-side restriction: the public Hugging Face Spaces can still be accessed outside the Studio, and their own policies/queues apply. Text generation runs through the server-side Edge Function and refunds the app quota when the provider fails or returns no result.

## Data and security
- Film projects and source media are not synced to Supabase by this integration; they remain in the browser.
- Supabase stores accounts, roles, and daily aggregate usage counters only.
- `profiles` and `ai_usage_daily` have RLS enabled and direct table access revoked from browser roles. No browser-facing RLS policies are intentionally defined; the Edge Functions access these tables through the service-role client.
- The owner allowlist is stored in the private schema and is not exposed through the REST API.
- Legacy `auth.uid()` quota RPCs are revoked from `anon`, `authenticated` and `service_role`; the current server-only quota RPCs are callable only by `service_role`.
- Supabase Security Advisor currently reports **Leaked Password Protection Disabled**. Enable leaked-password protection in the Supabase Dashboard under Authentication security settings; the connected Supabase tools do not expose this Auth toggle.
- Never commit the Supabase service-role key or Hugging Face tokens.


## Text generation completeness
- The Gemma 4 Space accepts up to 4,000 generated tokens, but the Studio previously sent a smaller per-task cap. The current Edge Function uses larger task-aware caps.
- A response must include the server-requested completion marker before the Studio accepts it as a successful draft. If the first response is incomplete, the function makes one bounded continuation request using the partial response as context. If the marker is still missing after that continuation, the function discards the partial output, returns an incomplete-generation error, and attempts to restore the daily text quota.
- The hosted Space currently reports a generic completion reason, so the marker contract is used to detect likely output cutoffs. Generation can still fail when the hosted inference queue or execution time limit is reached.
