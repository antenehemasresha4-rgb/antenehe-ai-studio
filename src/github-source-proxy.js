// Cloudflare online-first edge gateway for the public Studio shell.
// The source origin is pinned to an immutable Git commit; the Worker caches
// static module assets at the edge and never receives Supabase/service secrets.
const BASE = "https://raw.githubusercontent.com/antenehemasresha4-rgb/antenehe-ai-studio/64d45f8e219afccadc70e02d8ae3ad31cecc93bf";
const ALLOWED = new Set([
  "/index.html","/app.js","/audio-studio.js","/cloud-media-lab.js","/core.js",
  "/kaggle-bridge.js","/manifest.json","/movie-studio.js","/sample-film.js",
  "/studio-auth.js","/styles.css","/sw.js","/video-editor.js",
  "/assets/app-icon-192.png","/assets/app-icon-512.png","/assets/app-icon.svg",
  "/assets/apple-touch-icon.png",
  "/workflows/wan2.2-ti2v-5b-api.json","/workflows/z-image-turbo-api.json"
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
  async fetch(request, env, ctx) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed.", {status:405,headers:{"Allow":"GET, HEAD"}});
    }
    const url=new URL(request.url);
    const path=url.pathname==="/" ? "/index.html" : url.pathname;
    if (!ALLOWED.has(path)) return new Response("Not found.",{status:404});
    const isHtml=path==="/index.html";
    const cache=await caches.default;
    if (!isHtml && request.method==="GET") {
      const cached=await cache.match(request);
      if (cached) return cached;
    }
    let upstream;
    try {
      upstream=await fetch(BASE+path,{method:request.method,headers:{"Accept":"*/*"}});
    } catch {
      return new Response("Studio source origin is temporarily unavailable.",{status:502});
    }
    if (!upstream.ok) return new Response("Studio asset unavailable.",{status:upstream.status});
    const headers=new Headers(upstream.headers);
    headers.set("Content-Type",mime(path));
    headers.set("X-Content-Type-Options","nosniff");
    headers.set("Referrer-Policy","strict-origin-when-cross-origin");
    headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
    headers.set("Cross-Origin-Resource-Policy","same-origin");
    if (path==="/sw.js") {
      headers.set("Service-Worker-Allowed","/");
      headers.set("Cache-Control","no-cache");
    } else if (isHtml || path==="/manifest.json") {
      headers.set("Cache-Control","no-cache");
    } else {
      headers.set("Cache-Control","public, max-age=86400, immutable");
    }
    const response=new Response(request.method==="HEAD"?null:upstream.body,{status:200,headers});
    if (!isHtml && request.method==="GET") ctx.waitUntil(cache.put(request,response.clone()));
    return response;
  }
};
