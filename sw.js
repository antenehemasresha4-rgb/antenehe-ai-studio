const CACHE_NAME = "antenehe-studio-shell-v15";
const CACHE_PREFIX = "antenehe-studio-shell-";
const REQUIRED_ASSETS = ["./?v=20261213-cspfix1", "./index.html?v=20261213-cspfix1", "./styles.css?v=20261213-cspfix1", "./app.js?v=20261213-cspfix1"];
const OPTIONAL_ASSETS = [
  "./studio-auth.js",
  "./core.js",
  "./cloud-media-lab.js",
  "./movie-studio.js",
  "./audio-studio.js",
  "./video-editor.js",
  "./kaggle-bridge.js",
  "./sample-film.js",
  "./workflows/z-image-turbo-api.json",
  "./workflows/wan2.2-ti2v-5b-api.json",
  "./manifest.json",
  "./assets/app-icon.svg",
  "./assets/app-icon-192.png",
  "./assets/app-icon-512.png",
  "./assets/apple-touch-icon.png"
];

function hasExpectedContentType(url, response) {
  const path = url.pathname.toLowerCase();
  const type = (response.headers.get("content-type") || "").toLowerCase();

  if (path.endsWith(".css")) return type.includes("text/css");
  if (path.endsWith(".js")) return type.includes("javascript") || type.includes("ecmascript");
  if (path.endsWith(".json")) return type.includes("application/json") || type.includes("text/json");
  if (path === "/" || path.endsWith(".html")) return type.includes("text/html");
  return true;
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(REQUIRED_ASSETS);
    await Promise.allSettled(OPTIONAL_ASSETS.map(asset => cache.add(asset)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isNavigation = request.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html";

  event.respondWith((async () => {
    try {
      // Revalidate app-shell files instead of serving an old cached CSS/JS bundle.
      const freshRequest = isNavigation ? request : new Request(request, { cache: "reload" });
      const response = await fetch(freshRequest);

      if (response.ok && hasExpectedContentType(url, response)) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
        return response;
      }

      const cached = await caches.match(request);
      if (cached) return cached;

      if (isNavigation) {
        const index = await caches.match("./index.html");
        if (index) return index;
      }

      if (response.ok) {
        return new Response("Studio asset returned an unexpected Content-Type.", {
          status: 502,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
        });
      }
      return response;
    } catch {
      const cached = await caches.match(request);
      if (cached) return cached;

      // Only navigation may fall back to index.html. Never send HTML as CSS or JavaScript.
      if (isNavigation) {
        const index = await caches.match("./index.html");
        if (index) return index;
      }

      return new Response("Studio asset unavailable while offline.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
  })());
});
