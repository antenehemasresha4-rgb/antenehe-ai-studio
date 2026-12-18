import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const FEATURES = new Map([
  ["text", 5],
  ["image", 2],
  ["video", 1],
  ["voice", 3],
  ["sfx", 3],
]);
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function hashGuestIp(ip: string, pepper: string): Promise<string> {
  const bytes = new TextEncoder().encode(ip + ":" + pepper);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ ok: false, error: "POST required." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ ok: false, error: "Server configuration is incomplete." }, 503);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 2048) return json({ ok: false, error: "Request is too large." }, 413);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const action = body.action === "status" ? "status" : body.action === "release" ? "release" : "consume";
  const feature = body.feature;
  if (action !== "status" && (typeof feature !== "string" || !FEATURES.has(feature))) {
    return json({ ok: false, error: "Unsupported AI feature." }, 400);
  }

  const authorization = request.headers.get("Authorization") ?? "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (authorization && (!tokenMatch?.[1] || tokenMatch[1].length > 12000)) {
    return json({ ok: false, error: "Invalid authorization header." }, 401);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  if (tokenMatch?.[1]) {
    const { data: authData, error: authError } = await admin.auth.getUser(tokenMatch[1]);
    const user = authData?.user ?? null;
    if (authError || !user) {
      return json({ ok: false, error: "Your session is invalid or expired. Sign in again." }, 401);
    }
    if (!user.email_confirmed_at) {
      return json({ ok: false, error: "Verify your email before using AI services." }, 403);
    }

    if (action === "status") {
      const today = new Date().toISOString().slice(0, 10);
      const [{ data: profile, error: profileError }, { data: rows, error: usageError }] = await Promise.all([
        admin.from("profiles").select("role").eq("id", user.id).maybeSingle(),
        admin.from("ai_usage_daily").select("feature,used").eq("user_id", user.id).eq("usage_date", today),
      ]);
      if (profileError || usageError || !profile) {
        console.error(JSON.stringify({
          event: "quota_status_failed",
          user_id: user.id,
          message: profileError?.message || usageError?.message || "Studio profile missing.",
        }));
        return json({ ok: false, error: "Could not load your Studio account status." }, 503);
      }

      const role = profile.role === "owner" ? "owner" : "member";
      const usedByFeature = new Map((rows ?? []).map(row => [row.feature, Number(row.used) || 0]));
      const features = Object.fromEntries([...FEATURES.entries()].map(([name, limit]) => {
        const used = role === "owner" ? 0 : (usedByFeature.get(name) ?? 0);
        return [name, {
          daily_limit: role === "owner" ? -1 : limit,
          used,
          remaining: role === "owner" ? -1 : Math.max(limit - used, 0),
        }];
      }));
      return json({ ok: true, status: { role, features, usage_date: today } });
    }

    if (action === "release") {
      const { data, error } = await admin.rpc("release_ai_quota", { p_user_id: user.id, p_feature: feature });
      if (error) return json({ ok: false, error: "Could not restore reserved AI usage." }, 503);
      return json({ ok: true, released: true, quota: data });
    }
    const { data, error } = await admin.rpc("consume_ai_quota", {
      p_user_id: user.id,
      p_feature: feature,
    });
    if (error) {
      console.error(JSON.stringify({ event: "member_quota_failed", user_id: user.id, feature, message: error.message }));
      return json({ ok: false, error: "Could not verify your AI usage limit. Try again later." }, 503);
    }
    if (data?.allowed !== true) {
      return json({
        ok: false,
        error: "Your daily usage allowance for this AI tool has been reached. Try again tomorrow.",
        quota: data,
      }, 429);
    }
    return json({ ok: true, quota: data });
  }

  if (action === "status") {
    return json({ ok: false, error: "Sign in to load account status." }, 401);
  }

  // Supabase's API Gateway supplies this header. Never trust a body value or
  // client-provided x-forwarded-for header as the guest IP.
  const ip = request.headers.get("cf-connecting-ip")?.trim() ?? "";
  if (!ip || ip.length > 128) {
    return json({ ok: false, error: "Guest rate limiting is temporarily unavailable. Sign in to continue." }, 503);
  }

  const ipHash = await hashGuestIp(ip, serviceRoleKey);
  if (action === "release") {
    const { data, error } = await admin.rpc("release_guest_ai_quota", { p_ip_hash: ipHash, p_feature: feature });
    if (error) return json({ ok: false, error: "Could not restore reserved guest AI usage." }, 503);
    return json({ ok: true, released: true, quota: data });
  }
  const { data, error } = await admin.rpc("consume_guest_ai_quota", { p_ip_hash: ipHash, p_feature: feature });
  if (error) {
    console.error(JSON.stringify({ event: "guest_quota_failed", feature, message: error.message }));
    return json({ ok: false, error: "Could not verify guest usage. Try again later." }, 503);
  }
  if (data?.allowed !== true) {
    return json({
      ok: false,
      error: "Your daily guest allowance for this AI tool has been used. Sign in for higher daily usage limits.",
      quota: data,
    }, 429);
  }
  return json({ ok: true, quota: data });
});
