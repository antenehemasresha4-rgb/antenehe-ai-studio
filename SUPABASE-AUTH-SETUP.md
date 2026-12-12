# Supabase account and public-access setup

This branch adds account access and server-controlled AI quotas without moving film project data off the user's device.

## Supabase project
- Project ID: `bcwctlmhxjclftpgpelf`
- The browser uses only the publishable key embedded in `studio-auth.js`.
- The Supabase service-role key is never included in browser code or Git.
- `studio-generate` is a Supabase Edge Function with JWT verification enabled.

## Required Auth dashboard settings
Before opening sign-up to the public:
1. In Supabase Dashboard → Authentication → Sign In / Providers, enable Email/password sign-in.
2. Keep email confirmation enabled. Do not disable confirmation.
3. In Authentication → URL Configuration, set the Site URL to the deployed public Studio URL.
4. Add the exact deployed Studio URL (and any required callback path) to the Redirect URLs allowlist. Do not add broad wildcard domains unless they are specifically required and reviewed.
5. Send one test sign-up and confirm the redirect returns to the Studio.

The public deployment URL must be known before completing steps 3–4. A protected preview URL is not a public production URL.

## Owner account
The email `antenehemasresha4@gmail.com` is in the private database owner allowlist.
1. Open the deployed Studio.
2. Choose Account → Create account.
3. Sign up with that exact email and verify it using the confirmation email.
4. Return to the Studio and sign in. The database trigger assigns the `owner` role only after Supabase reports the email as confirmed.
5. Confirm the Account panel shows Owner.

Never promote an account by editing browser state or by allowing users to update `profiles.role`. Direct table writes are revoked and RLS is enabled.

## Public, member and owner access
- Visitors can use local editing, project planning, prompt building, JSON backup/restore and the Final Video Editor without signing in. Their project data remains in local IndexedDB/localStorage.
- Public guests can use each AI feature once per day, enforced server-side by a keyed hash of the Supabase gateway IP. The database stores only a SHA-256 digest, not the raw IP address.
- Registered, verified members have daily application limits: Text 5 successful generations; Image 2 attempts; Video 1 attempt; Voice 3 attempts; Sound FX 3 attempts.
- The owner role bypasses these application-level counters. External model providers still enforce their own usage limits, GPU queues and availability.
- Provider-side limits, sleeping Spaces, GPU queues, and availability still apply. Owner access does not make an external model unlimited or guarantee inference.

For image/video/voice/sound calls that currently run directly from the browser to Hugging Face Spaces, a quota is reserved before the remote request. Failed requests may still consume an attempt. This is intentional because a client-side refund would let users bypass limits. Text generation runs through the server-side Edge Function and refunds the application quota when the provider fails or returns no result.

## Data and security
- Film projects and source media are not synced to Supabase by this integration; they remain in the browser.
- Supabase stores accounts, roles, and daily aggregate usage counters only.
- `profiles` and `ai_usage_daily` have RLS enabled and direct table access revoked from browser roles.
- The owner allowlist is stored in the private schema and is not exposed through the REST API.
- Never commit the Supabase service-role key or Hugging Face tokens.
