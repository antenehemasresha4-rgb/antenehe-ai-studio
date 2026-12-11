const SPACE_API = "https://kenken999-gemma-4-e4b-it-gm.hf.space/v1/chat/completions";
const MAX_BODY_BYTES = 110000;
const MAX_PROMPT_CHARS = 28000;
const ALLOWED_TASKS = new Set(["concept", "outline", "screenplay", "scene", "characters", "storyboard", "shotlist", "visual", "dialogue"]);
const ALLOWED_LANGUAGES = new Set(["am", "en"]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, private",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer"
    }
  });
}

function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function onRequest({ request, env = {} }) {
  if (request.method !== "POST") return json({ ok: false, error: "POST required." }, 405);

  // This API is intentionally enabled only on the dedicated QA branch.
  // The Cloudflare project must also have Access enabled for preview deployments.
  if (env.CF_PAGES_BRANCH !== "feature/platinum-film-studio-v1") {
    return json({ ok: false, error: "This AI endpoint is disabled on this deployment." }, 404);
  }
  if (!isSameOrigin(request)) return json({ ok: false, error: "Same-origin requests only." }, 403);

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return json({ ok: false, error: "Request is too large." }, 413);

  let raw;
  try {
    raw = await request.text();
  } catch {
    return json({ ok: false, error: "Could not read request body." }, 400);
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json({ ok: false, error: "Request is too large." }, 413);
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "Invalid JSON body." }, 400);
  }

  const { task, language = "am", system, prompt } = body ?? {};
  if (!ALLOWED_TASKS.has(task)) return json({ ok: false, error: "Unknown movie task." }, 400);
  if (!ALLOWED_LANGUAGES.has(language)) return json({ ok: false, error: "Unsupported language." }, 400);
  if (typeof system !== "string" || system.length < 30 || system.length > 6000) {
    return json({ ok: false, error: "Invalid system instruction." }, 400);
  }
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > MAX_PROMPT_CHARS) {
    return json({ ok: false, error: "Creative brief is missing or too long." }, 400);
  }

  const headers = { "content-type": "application/json", "accept": "application/json" };
  const hfToken = typeof env.HF_TOKEN === "string" ? env.HF_TOKEN.trim() : "";
  if (hfToken) headers.authorization = "Bearer " + hfToken;

  try {
    const response = await fetch(SPACE_API, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: "gemma-4-e4b",
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
        top_p: 0.9,
        max_tokens: 512
      }),
      signal: AbortSignal.timeout(54000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const upstream = payload?.error?.message || payload?.error || payload?.detail || "Hugging Face Space returned an error.";
      return json({ ok: false, error: String(upstream).slice(0, 500), upstreamStatus: response.status }, 502);
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return json({ ok: false, error: "Hugging Face returned no generated text. Try again or use the prompt fallback." }, 502);
    }
    return json({
      ok: true,
      content: content.trim(),
      model: payload.model || "gemma-4-e4b",
      usage: payload.usage || null
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return json({
      ok: false,
      error: timedOut
        ? "The AI model took too long. Try a shorter request or use Build prompt only."
        : "The Hugging Face model Space is unavailable. Try again later or use Build prompt only."
    }, timedOut ? 504 : 503);
  }
}
