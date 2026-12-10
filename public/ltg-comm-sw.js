const CACHE = "ltg-comm-static-v1";
const STATIC_ASSETS = ["/favicon.png?v=5", "/media/logo.png?v=5"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Ne jamais mettre en cache les pages authentifiées, les API, les fonctions serveur ou les données de messagerie.
  if (url.pathname.startsWith("/mail") || url.pathname.startsWith("/api/") || url.pathname.startsWith("/_server/") || url.pathname.includes("functions")) return;
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/media/") || url.pathname === "/favicon.png") {
    event.respondWith(caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request).then((response) => {
        if (response.ok && response.type === "basic") cache.put(request, response.clone());
        return response;
      });
      return cached || network;
    }));
  }
});