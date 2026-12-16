// Cloudflare online-first edge gateway for the public Studio shell.
// The source origin is pinned to an immutable Git commit; the Worker caches
// static module assets at the edge and never receives Supabase/service secrets.
const BASE = "https://raw.githubusercontent.com/antenehemasresha4-rgb/antenehe-ai-studio/fe370e728fe002fb94d81f7c35d642089863616e";
const CACHE_REV = "fe370e728fe002fb94d81f7c35d642089863616e";
const ALLOWED = new Set([
  "/index.html","/app.js","/audio-studio.js","/cloud-media-lab.js","/core.js",
  "/kaggle-bridge.js","/film-render-plan.js","/manifest.json","/movie-studio.js","/sample-film.js",
  "/studio-auth.js","/styles.css","/sw.js","/video-editor.js",
  "/assets/app-icon-192.png","/assets/app-icon-512.png","/assets/app-icon.svg",
  "/assets/apple-touch-icon.png"
]);
const MIME = {
  ".html":"text/html; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",
  ".json":"application/json; charset=utf-8",
  ".svg":"image/svg+xml",
  ".png":"image/png"
};
function mime(path) {
  const dot=path.lastIndexOf(".");
  return MIME[dot>=0?path.slice(dot):""] || "application/octet-stream";
}
export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed.", {status:405,headers:{"Allow":"GET, HEAD"}});
    }
    const url=new URL(request.url);
    const path=url.pathname==="/" ? "/index.html" : url.pathname;
    if (!ALLOWED.has(path)) return new Response("Not found.",{status:404});
    const isHtml=path==="/index.html";
    const cache = globalThis.caches?.default;
    const cacheKey = new Request(new URL(path + "?__studio_source=" + CACHE_REV, url.origin).toString(), { method: "GET" });
    if (cache && request.method === "GET") {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
    }
    let upstream;
    try {
      upstream=await fetch(BASE+path,{method:request.method,headers:{"Accept":"*/*"}});
    } catch {
      const fallback = cache ? await cache.match(cacheKey) : null;
      if (fallback) return fallback;
      return new Response("Studio source origin is temporarily unavailable.",{status:502});
    }
    if (!upstream.ok) return new Response("Studio asset unavailable.",{status:upstream.status});
    const headers=new Headers(upstream.headers);
    // GitHub Raw can attach a restrictive sandbox CSP to source files.
    // Never inherit an upstream document policy onto the hosted Studio.
    headers.delete("Content-Security-Policy");
    headers.delete("Content-Security-Policy-Report-Only");
    headers.set("Content-Type",mime(path));
    headers.set("X-Content-Type-Options","nosniff");
    headers.set("Referrer-Policy","strict-origin-when-cross-origin");
    headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
    headers.set("Cross-Origin-Resource-Policy","same-origin");
    headers.set("Content-Security-Policy",[
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src 'self' https://esm.sh https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://cdn.jsdelivr.net",
      "connect-src 'self' https://bcwctlmhxjclftpgpelf.supabase.co https://*.supabase.co https://*.hf.space https://huggingface.co https://*.huggingface.co https://cdn.jsdelivr.net https://esm.sh wss://*.hf.space wss://*.gradio.live",
      "media-src 'self' data: blob: https:",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
      "frame-src 'self' https://www.kaggle.com https://*.hf.space https://*.gradio.live",
      "upgrade-insecure-requests"
    ].join("; "));
    if (path==="/sw.js") {
      headers.set("Service-Worker-Allowed","/");
      headers.set("Cache-Control","no-cache");
    } else if (isHtml || path==="/manifest.json") {
      headers.set("Cache-Control","public, max-age=300, stale-while-revalidate=86400");
    } else {
      // The Worker is pinned to an immutable Git commit, so these assets are immutable too.
      headers.set("Cache-Control","public, max-age=86400, stale-while-revalidate=604800");
    }
    const response=new Response(request.method==="HEAD"?null:upstream.body,{status:200,headers});
    if (cache && request.method === "GET" && path !== "/sw.js") {
      try { await cache.put(cacheKey, response.clone()); } catch { /* Cache is an optimization, never a serving dependency. */ }
    }
    return response;
  }
};
