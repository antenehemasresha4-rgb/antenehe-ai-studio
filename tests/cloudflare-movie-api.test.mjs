import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/movie-ai.js";

const goodBody = {
  task: "concept", language: "am",
  system: "You are a professional Ethiopian film director and screenwriter.",
  prompt: "Create a short Amharic film concept with a clear dramatic conflict."
};
function request(body = goodBody, headers = {}) {
  return new Request("https://preview.example.pages.dev/api/movie-ai", {
    method: "POST",
    headers: { origin: "https://preview.example.pages.dev", "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}
const accessDomain = "https://test-team.cloudflareaccess.com";
const accessAud = "private-preview-test-aud";
function b64url(value) {
  return Buffer.from(value).toString("base64url");
}
async function createAccessToken() {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048,
    publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  Object.assign(publicJwk, { kid: "test-key-" + Math.random().toString(36).slice(2), use: "sig", alg: "RS256" });
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: publicJwk.kid }));
  const payload = b64url(JSON.stringify({
    iss: accessDomain, aud: [accessAud], sub: "test-user",
    iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+300
  }));
  const data = header + "." + payload;
  const signature = await crypto.subtle.sign(
    { name: "RSASSA-PKCS1-v1_5" }, pair.privateKey, new TextEncoder().encode(data)
  );
  return { token: data + "." + Buffer.from(signature).toString("base64url"), jwk: publicJwk };
}

test("Cloudflare Movie API requires POST", async () => {
  const response = await onRequest({ request: new Request("https://preview.example.pages.dev/api/movie-ai"), env: { APP_MODE: "private-preview" } });
  assert.equal(response.status, 405);
});

test("Cloudflare Movie API is disabled outside the private preview environment", async () => {
  const response = await onRequest({ request: request(), env: { APP_MODE: "production-disabled" } });
  assert.equal(response.status, 404);
});

test("Cloudflare Movie API rejects cross-origin requests", async () => {
  const response = await onRequest({ request: request(goodBody, { origin: "https://attacker.example" }), env: { APP_MODE: "private-preview" } });
  assert.equal(response.status, 403);
});

test("Cloudflare Movie API fails closed without Access authentication settings", async () => {
  const response = await onRequest({ request: request(), env: { APP_MODE: "private-preview" } });
  assert.equal(response.status, 403);
});

test("Cloudflare Movie API rejects JWTs with the wrong audience", async () => {
  const { token } = await createAccessToken();
  const response = await onRequest({
    request: request(goodBody, { "cf-access-jwt-assertion": token }),
    env: { APP_MODE: "private-preview", CF_ACCESS_TEAM_DOMAIN: accessDomain, CF_ACCESS_AUD: "wrong-audience" }
  });
  assert.equal(response.status, 403);
});

test("Cloudflare Movie API rejects invalid JWT signatures", async () => {
  const originalFetch = globalThis.fetch;
  const { token, jwk } = await createAccessToken();
  const damaged = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  try {
    const response = await onRequest({
      request: request(goodBody, { "cf-access-jwt-assertion": damaged }),
      env: { APP_MODE: "private-preview", CF_ACCESS_TEAM_DOMAIN: accessDomain, CF_ACCESS_AUD: accessAud }
    });
    assert.equal(response.status, 403);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cloudflare Movie API validates task before contacting the model", async () => {
  const originalFetch = globalThis.fetch;
  const { token, jwk } = await createAccessToken();
  globalThis.fetch = async url => String(url).endsWith("/cdn-cgi/access/certs")
    ? new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })
    : new Response(JSON.stringify({ choices: [{ message: { content: "should not run" } }] }), { status: 200 });
  try {
    const response = await onRequest({
      request: request({ ...goodBody, task: "shell" }, { "cf-access-jwt-assertion": token }),
      env: { APP_MODE: "private-preview", CF_ACCESS_TEAM_DOMAIN: accessDomain, CF_ACCESS_AUD: accessAud }
    });
    assert.equal(response.status, 400);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cloudflare Movie API verifies Access JWT and proxies the writing request", async () => {
  const originalFetch = globalThis.fetch;
  const { token, jwk } = await createAccessToken();
  let modelCalls = 0;
  globalThis.fetch = async (url, options = {}) => {
    if (String(url).endsWith("/cdn-cgi/access/certs")) {
      return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
    }
    modelCalls++;
    return new Response(JSON.stringify({
      model: "gemma-4-e4b",
      choices: [{ message: { content: "የተፈጠረ የፊልም ሀሳብ" } }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await onRequest({
      request: request(goodBody, { "cf-access-jwt-assertion": token }),
      env: {
        APP_MODE: "private-preview",
        CF_ACCESS_TEAM_DOMAIN: accessDomain,
        CF_ACCESS_AUD: accessAud,
        HF_TOKEN: "hf_test_read_only"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.content, "የተፈጠረ የፊልም ሀሳብ");
    assert.equal(modelCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cloudflare Movie API refuses oversized requests after Access validation", async () => {
  const originalFetch = globalThis.fetch;
  const { token, jwk } = await createAccessToken();
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  try {
    const response = await onRequest({
      request: request(goodBody, { "content-length": "120000", "cf-access-jwt-assertion": token }),
      env: { APP_MODE: "private-preview", CF_ACCESS_TEAM_DOMAIN: accessDomain, CF_ACCESS_AUD: accessAud }
    });
    assert.equal(response.status, 413);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("Cloudflare Movie API accepts an Access team domain typed without https://", async () => {
  const originalFetch = globalThis.fetch;
  const { token, jwk } = await createAccessToken();
  globalThis.fetch = async url => String(url).endsWith("/cdn-cgi/access/certs")
    ? new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })
    : new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
  try {
    const response = await onRequest({
      request: request({ ...goodBody, task: "shell" }, { "cf-access-jwt-assertion": token }),
      env: { APP_MODE: "private-preview", CF_ACCESS_TEAM_DOMAIN: accessDomain.replace(/^https:\/\//, ""), CF_ACCESS_AUD: accessAud }
    });
    // 400 (unknown task) proves the JWT passed; a bad domain would give 403.
    assert.equal(response.status, 400);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
