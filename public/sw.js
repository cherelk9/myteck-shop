const VERSION = "myteck-store-pwa-v7";
const APP_SHELL = ["/", "/discovery", "/cart", "/orders", "/notifications", "/profile", "/stores", "/messages", "/m-store", "/create-store", "/login", "/manifest.webmanifest?v=20261207-store", "/icon.svg?v=20261207-store", "/myteck-store-logo.svg", "/myteck-logo.jpg?v=20261207-store"];
const API_CACHE = "myteck-shop-api-v2";

self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  const title = data.title || "Nouveau produit sur Myteck Store";
  const options = {
    body: data.body || data.productName || "Un nouveau produit vient d’être ajouté.",
    icon: "/icon.svg",
    badge: "/icon.svg",
    image: data.image || "/myteck-store-logo.svg",
    tag: data.productId ? "myteck-product-" + data.productId : "myteck-new-product",
    renotify: false,
    requireInteraction: false,
    data: { url: data.url || "/discovery", product: data }
  };
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const visible = clientsList.find(client => client.visibilityState === "visible");
    if (visible) {
      visible.postMessage({ type: "MYTECK_NEW_PRODUCT", payload: data });
      return;
    }
    await self.registration.showNotification(title, options);
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/discovery", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if ("focus" in client) {
        await client.focus();
        client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(async cache => { await Promise.allSettled(APP_SHELL.map(path => cache.add(path))); }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => ![VERSION, API_CACHE].includes(key)).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) {
    if (request.destination !== "image") return;
    event.respondWith((async()=>{const cache=await caches.open(VERSION);try{const response=await fetch(request);if(response.ok||response.type==="opaque")await cache.put(request,response.clone());return response;}catch{return (await cache.match(request))||new Response("",{status:504});}})());
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    event.respondWith((async () => {
      const cache = await caches.open(API_CACHE);
      try {
        const response = await fetch(request);
        if (response.ok && (["/api/catalog", "/api/categories"].includes(url.pathname) || url.pathname.startsWith("/api/images/") || url.pathname.startsWith("/api/store-logo/") || url.pathname.startsWith("/api/products/"))) await cache.put(request, response.clone());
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
  event.respondWith((async()=>{try{const response=await fetch(request);if(response.ok&&(url.pathname.startsWith("/_next/static/")||url.pathname.startsWith("/fonts/")||request.headers.get("RSC")==="1"||url.searchParams.has("_rsc"))){const cache=await caches.open(VERSION);await cache.put(request,response.clone());}return response;}catch{return (await caches.match(request))||new Response("",{status:504});}})());
});
