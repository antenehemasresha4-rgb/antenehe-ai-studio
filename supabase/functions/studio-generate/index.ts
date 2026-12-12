import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  TASK_TOKEN_BUDGETS,
  CONTINUATION_TOKEN_BUDGET,
  MAX_GENERATION_ROUNDS,
  buildInitialMessages,
  buildContinuationMessages,
  appendGenerationChunk,
  getAssistantText,
  hasCompletionMarker,
  stripCompletionMarker,
} from "./generation-core.js";

const SPACE_API = "https://kenken999-gemma-4-e4b-it-gm.hf.space/v1/chat/completions";
const ALLOWED_TASKS = new Set(["concept", "outline", "screenplay", "scene", "characters", "storyboard", "shotlist", "visual", "dialogue"]);
const ALLOWED_LANGUAGES = new Set(["am", "en"]);
const MAX_PROMPT_CHARS = 28000;
const MAX_BODY_BYTES = 110000;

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

  const authHeader = request.headers.get("Authorization") ?? "";
  const token = authHeader.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (authHeader && (!token || token.length > 12000)) {
    return json({ ok: false, error: "Invalid authorization header." }, 401);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  let user: { id: string; email_confirmed_at?: string | null } | null = null;
  let guestIpHash: string | null = null;

  if (token) {
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    user = authData?.user ?? null;
    if (authError || !user) {
      return json({ ok: false, error: "Your session is invalid or expired. Sign in again." }, 401);
    }
    if (!user.email_confirmed_at) {
      return json({ ok: false, error: "Verify your email before using AI generation." }, 403);
    }
  } else {
    // Trust the IP header injected by Supabase's API Gateway, not a client
    // supplied X-Forwarded-For value. Store only a keyed SHA-256 digest.
    const ip = request.headers.get("cf-connecting-ip")?.trim() ?? "";
    if (!ip || ip.length > 128) {
      return json({ ok: false, error: "Guest rate limiting is temporarily unavailable. Sign in to continue." }, 503);
    }
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(ip + ":" + serviceRoleKey),
    );
    guestIpHash = Array.from(
      new Uint8Array(digest),
      value => value.toString(16).padStart(2, "0"),
    ).join("");
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return json({ ok: false, error: "Request is too large." }, 413);
  }

  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return json({ ok: false, error: "Could not read request body." }, 400);
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json({ ok: false, error: "Request is too large." }, 413);
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const task = body.task;
  const language = body.language ?? "am";
  const system = body.system;
  const prompt = body.prompt;

  if (typeof task !== "string" || !ALLOWED_TASKS.has(task)) {
    return json({ ok: false, error: "Unknown movie task." }, 400);
  }
  if (typeof language !== "string" || !ALLOWED_LANGUAGES.has(language)) {
    return json({ ok: false, error: "Unsupported language." }, 400);
  }
  if (typeof system !== "string" || system.length < 30 || system.length > 6000) {
    return json({ ok: false, error: "Invalid system instruction." }, 400);
  }
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > MAX_PROMPT_CHARS) {
    return json({ ok: false, error: "Creative brief is missing or too long." }, 400);
  }

  const quotaResult = user
    ? await admin.rpc("consume_ai_quota", { p_user_id: user.id, p_feature: "text" })
    : await admin.rpc("consume_guest_ai_quota", { p_ip_hash: guestIpHash, p_feature: "text" });
  const quota = quotaResult.data;
  const quotaError = quotaResult.error;

  if (quotaError || quota?.allowed !== true) {
    if (quotaError) {
      console.error(JSON.stringify({
        event: "quota_check_failed",
        user_id: user?.id ?? null,
        visitor_type: user ? "member" : "guest",
        message: quotaError.message,
      }));
      return json({ ok: false, error: "Could not verify AI usage limits. Try again later." }, 503);
    }
    return json({
      ok: false,
      error: user
        ? "Your free daily AI text limit has been reached. Try again tomorrow."
        : "Your free guest AI text limit has been used today. Sign in for a larger daily limit.",
      quota,
    }, 429);
  }

  let charged = true;
  const refund = async () => {
    if (!charged) return;
    charged = false;
    const refundResult = user
      ? await admin.rpc("release_ai_quota", { p_user_id: user.id, p_feature: "text" })
      : await admin.rpc("release_guest_ai_quota", { p_ip_hash: guestIpHash, p_feature: "text" });
    if (refundResult.error) {
      console.error(JSON.stringify({
        event: "quota_refund_failed",
        user_id: user?.id ?? null,
        visitor_type: user ? "member" : "guest",
        message: refundResult.error.message,
      }));
    }
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Accept": "application/json",
  };
  const hfToken = Deno.env.get("HF_TOKEN")?.trim() ?? "";
  if (hfToken) headers.Authorization = "Bearer " + hfToken;

  try {
    let messages = buildInitialMessages(system, prompt);
    let combinedContent = "";
    let modelName = "gemma-4-e4b";
    let generationRounds = 0;
    let lastFinishReason: string | null = null;

    // Each Space call is capped at 54s (the model Space reserves up to 50s of GPU time).
    // Two calls remain inside the Supabase Free request idle limit, while allowing one continuation.
    for (let round = 0; round < MAX_GENERATION_ROUNDS; round++) {
      generationRounds = round + 1;
      const maxTokens = round === 0
        ? (TASK_TOKEN_BUDGETS[String(task)] ?? 1400)
        : CONTINUATION_TOKEN_BUDGET;

      const upstream = await fetch(SPACE_API, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: "gemma-4-e4b",
          messages,
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: maxTokens,
        }),
        signal: AbortSignal.timeout(54000),
      });

      const result = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        await refund();
        const upstreamMessage = (result as any)?.error?.message
          || (result as any)?.error
          || (result as any)?.detail
          || "The free AI model is temporarily unavailable.";
        return json({
          ok: false,
          error: String(upstreamMessage).slice(0, 400),
          upstreamStatus: upstream.status,
          quotaRefunded: true,
          generationRounds,
        }, 502);
      }

      const chunk = getAssistantText(result);
      if (!chunk.trim()) {
        await refund();
        return json({
          ok: false,
          error: "The AI model returned no text. Your quota was restored. Try again or use Build prompt only.",
          quotaRefunded: true,
          generationRounds,
        }, 502);
      }

      combinedContent = appendGenerationChunk(combinedContent, chunk);
      modelName = typeof (result as any).model === "string" ? (result as any).model : modelName;
      lastFinishReason = typeof (result as any)?.choices?.[0]?.finish_reason === "string"
        ? (result as any).choices[0].finish_reason
        : null;

      if (hasCompletionMarker(combinedContent)) break;

      if (round + 1 < MAX_GENERATION_ROUNDS) {
        // The current public Space hard-codes finish_reason="stop", even when
        // max_new_tokens is reached. The explicit marker is therefore authoritative.
        messages = buildContinuationMessages(system, prompt, combinedContent);
        console.info(JSON.stringify({
          event: "ai_output_continuation",
          task,
          round: generationRounds,
          output_chars: combinedContent.length,
        }));
      }
    }

    if (!hasCompletionMarker(combinedContent)) {
      await refund();
      console.warn(JSON.stringify({
        event: "ai_output_incomplete",
        task,
        visitor_type: user ? "member" : "guest",
        generation_rounds: generationRounds,
        finish_reason: lastFinishReason,
        output_chars: combinedContent.length,
      }));
      return json({
        ok: false,
        truncated: true,
        error: "The AI response remained incomplete after an automatic continuation. The partial draft was discarded and your daily app quota was restored. Try a narrower task or a shorter creative brief.",
        quotaRefunded: true,
        generationRounds,
      }, 502);
    }

    const content = stripCompletionMarker(combinedContent);
    if (!content) {
      await refund();
      return json({
        ok: false,
        error: "The AI model returned an empty completed result. Your quota was restored.",
        quotaRefunded: true,
        generationRounds,
      }, 502);
    }

    charged = false; // Only a complete response keeps the single quota charge.
    return json({
      ok: true,
      content,
      model: modelName,
      quota,
      generationRounds,
    });
  } catch (error) {
    await refund();
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    console.error(JSON.stringify({
      event: "ai_provider_error",
      user_id: user?.id ?? null,
      visitor_type: user ? "member" : "guest",
      message: error instanceof Error ? error.message : String(error),
    }));
    return json({
      ok: false,
      error: timedOut
        ? "The AI model took too long. Your quota was restored. Try a shorter request."
        : "The AI model is unavailable. Your quota was restored. Try again later.",
      quotaRefunded: true,
    }, timedOut ? 504 : 503);
  }
});
