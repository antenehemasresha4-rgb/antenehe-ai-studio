const SPACE_API = "https://kenken999-gemma-4-e4b-it-gm.hf.space/v1/chat/completions";
const MAX_BODY_BYTES = 110000;
const MAX_PROMPT_CHARS = 28000;
const ALLOWED_TASKS = new Set(["concept", "outline", "screenplay", "scene", "characters", "storyboard", "shotlist", "visual", "dialogue"]);
const ALLOWED_LANGUAGES = new Set(["am", "en"]);
let jwksCache = null;
let jwksExpiresAt = 0;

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

function decodeBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function getAccessJwks(domain, kid) {
  if (jwksCache && Date.now() < jwksExpiresAt && jwksCache.some(key => key.kid === kid)) return jwksCache;
  const response = await fetch(domain + "/cdn-cgi/access/certs", {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Could not retrieve Cloudflare Access signing keys.");
  const data = await response.json();
  if (!Array.isArray(data.keys) || !data.keys.length) throw new Error("Cloudflare Access returned no signing keys.");
  jwksCache = data.keys;
  jwksExpiresAt = Date.now() + 5 * 60 * 1000;
  return jwksCache;
}

async function verifyAccessJwt(token, env) {
  let domain = typeof env.CF_ACCESS_TEAM_DOMAIN === "string"
    ? env.CF_ACCESS_TEAM_DOMAIN.trim().replace(/\/+$/, "")
    : "";
  // Accept "team.cloudflareaccess.com" typed without https:// (common on phones).
  if (domain && !/^https:\/\//i.test(domain)) domain = "https://" + domain;
  const audience = typeof env.CF_ACCESS_AUD === "string" ? env.CF_ACCESS_AUD.trim() : "";
  if (!domain || !audience || !token || token.length > 12000) return false;

  let header, payload;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
    if (header.alg !== "RS256" || typeof header.kid !== "string") return false;
  } catch {
    return false;
  }

  const issuer = payload.iss;
  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (issuer !== domain || !audiences.includes(audience)) return false;
  if (!Number.isFinite(payload.exp) || payload.exp <= now) return false;
  if (Number.isFinite(payload.nbf) && payload.nbf > now + 30) return false;

  try {
    const keys = await getAccessJwks(domain, header.kid);
    const jwk = keys.find(key => key.kid === header.kid && key.kty === "RSA" && key.use === "sig");
    if (!jwk) return false;
    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const signedData = new TextEncoder().encode(token.split(".").slice(0, 2).join("."));
    return await crypto.subtle.verify(
      { name: "RSASSA-PKCS1-v1_5" },
      publicKey,
      decodeBase64Url(token.split(".")[2]),
      signedData
    );
  } catch {
    return false;
  }
}

export async function onRequest({ request, env = {} }) {
  if (request.method !== "POST") return json({ ok: false, error: "POST required." }, 405);

  // The AI proxy is intentionally enabled only on this QA branch.
  if (env.APP_MODE !== "private-preview" && env.CF_PAGES_BRANCH !== "feature/platinum-film-studio-v1") {
    return json({ ok: false, error: "This AI endpoint is disabled on this deployment." }, 404);
  }
  if (!isSameOrigin(request)) return json({ ok: false, error: "Same-origin requests only." }, 403);

  const accessJwt = request.headers.get("cf-access-jwt-assertion") || "";
  if (!await verifyAccessJwt(accessJwt, env)) {
    return json({ ok: false, error: "Cloudflare Access authentication is required for this private preview." }, 403);
  }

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
        max_tokens: 2048
      }),
      signal: AbortSignal.timeout(54000)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const upstream = result?.error?.message || result?.error || result?.detail || "Hugging Face Space returned an error.";
      return json({ ok: false, error: String(upstream).slice(0, 500), upstreamStatus: response.status }, 502);
    }
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return json({ ok: false, error: "Hugging Face returned no generated text. Try again or use the prompt fallback." }, 502);
    }
    return json({
      ok: true,
      content: content.trim(),
      model: result.model || "gemma-4-e4b",
      usage: result.usage || null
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
