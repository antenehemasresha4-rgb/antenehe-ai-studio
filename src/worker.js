const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, private",
    "x-content-type-options": "nosniff"
  }
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // No server-side AI proxy is hosted by this Worker. Current AI services
    // are called through their explicitly configured providers.
    if (url.pathname.startsWith("/api/")) {
      return json({ ok: false, error: "API endpoint not found." }, 404);
    }
    if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return new Response("Static asset binding is not configured.", { status: 503 });
    }
    return env.ASSETS.fetch(request);
  }
};
