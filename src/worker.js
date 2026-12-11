import { onRequest as movieAiOnRequest } from "../functions/api/movie-ai.js";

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
    if (url.pathname === "/api/movie-ai") {
      if (env.APP_MODE !== "private-preview") {
        return json({ ok: false, error: "The Movie AI endpoint is disabled on this deployment." }, 404);
      }
      return movieAiOnRequest({ request, env });
    }
    if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return new Response("Static asset binding is not configured.", { status: 503 });
    }
    return env.ASSETS.fetch(request);
  }
};
