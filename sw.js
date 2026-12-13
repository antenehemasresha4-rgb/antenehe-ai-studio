const CACHE="antenehe-studio-shell-v12";
const FILES=["./","./index.html","./styles.css","./app.js","./core.js","./cloud-media-lab.js","./movie-studio.js","./audio-studio.js","./video-editor.js","./kaggle-bridge.js","./sample-film.js","./tiktok-growth.js","./workflows/z-image-turbo-api.json","./workflows/wan2.2-ti2v-5b-api.json","./manifest.json","./assets/app-icon.svg","./assets/app-icon-192.png","./assets/app-icon-512.png","./assets/apple-touch-icon.png"];
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin)return;
 event.respondWith(caches.match(event.request).then(cached=>{
  if(cached)return cached;
  return fetch(event.request).then(response=>{
   if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
   return response;
  }).catch(()=>caches.match("./index.html"));
 }));
});
