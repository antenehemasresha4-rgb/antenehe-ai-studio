-- These auth.uid()-scoped functions were superseded by server-only RPCs
-- that receive an explicit user ID after Edge Function authentication.
-- They are not called by the current browser app or Edge Functions.
-- Remove execute access from every API role without touching user data.
revoke all on function public.get_my_studio_status() from public, anon, authenticated, service_role;
revoke all on function public.consume_my_ai_quota(text) from public, anon, authenticated, service_role;
revoke all on function public.release_my_ai_quota(text) from public, anon, authenticated, service_role;
