const VERSION = "myteck-shop-pwa-v2";
const APP_SHELL = ["/", "/manifest.webmanifest", "/icon.svg"];
const API_CACHE = "myteck-shop-api-v2";
self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => ![VERSION, API_CACHE].includes(key)).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET") return;\n  if (url.origin !== self.location.origin) {\n    if (request.destination !== "image") return;\n    event.respondWith((async()=>{const cache=await caches.open(VERSION);try{const response=await fetch(request);if(response.ok||response.type==="opaque")await cache.put(request,response.clone());return response;}catch{return (await cache.match(request))||new Response("",{status:504});}})());\n    return;\n  }
  if (url.pathname.startsWith("/api/")) {
    event.respondWith((async () => {
      const cache = await caches.open(API_CACHE);
      try {
        const response = await fetch(request);
        if (response.ok && (["/api/catalog", "/api/categories"].includes(url.pathname) || url.pathname.startsWith("/api/images/") || url.pathname.startsWith("/api/store-logo/"))) await cache.put(request, response.clone());
        return response;
      } catch {
        return (await cache.match(request)) || Response.json({error:"Hors connexion. Les données précédemment enregistrées restent accessibles."},{status:503});
      }
    })());
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try { const response=await fetch(request); if(response.ok){const cache=await caches.open(VERSION);await cache.put(request,response.clone());} return response; }
      catch { return (await caches.match(request)) || (await caches.match("/")) || new Response("Vous êtes hors connexion.",{status:503}); }
    })());
    return;
  }
  event.respondWith((async()=>{try{const response=await fetch(request);if(response.ok&&(url.pathname.startsWith("/_next/static/")||url.pathname.startsWith("/fonts/"))){const cache=await caches.open(VERSION);await cache.put(request,response.clone());}return response;}catch{return (await caches.match(request))||new Response("",{status:504});}})());
});
