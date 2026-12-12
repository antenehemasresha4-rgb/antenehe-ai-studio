import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const FEATURES = new Set(["text", "image", "video", "voice", "sfx"]);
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

  const feature = body.feature;
  if (typeof feature !== "string" || !FEATURES.has(feature)) {
    return json({ ok: false, error: "Unsupported AI feature." }, 400);
  }

  // Supabase's API Gateway supplies this header. Never accept an IP address
  // from a user-controlled request body or x-forwarded-for header.
  const ip = request.headers.get("cf-connecting-ip")?.trim() ?? "";
  if (!ip || ip.length > 128) {
    return json({ ok: false, error: "Guest rate limiting is temporarily unavailable. Sign in to continue." }, 503);
  }

  const ipHash = await hashGuestIp(ip, serviceRoleKey);
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data, error } = await admin.rpc("consume_guest_ai_quota", {
    p_ip_hash: ipHash,
    p_feature: feature,
  });
  if (error) {
    console.error(JSON.stringify({ event: "guest_quota_failed", feature, message: error.message }));
    return json({ ok: false, error: "Could not verify guest usage. Try again later." }, 503);
  }

  if (data?.allowed !== true) {
    return json({
      ok: false,
      error: "Your free guest limit for this AI tool has been used today. Sign in for larger daily limits.",
      quota: data,
    }, 429);
  }

  return json({ ok: true, quota: data });
});
