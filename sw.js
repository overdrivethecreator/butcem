const cacheName = "butcem-" + self.registration.scope + "-v1";
const files = [
  "./",
  "./index.html",
  "./style.css",
  "./finance.js",
  "./app.js",
  "./manifest.webmanifest",
  "./180.png",
  "./192.png",
  "./512.png",
];
self.oninstall = (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(files)));
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (
          k.startsWith("butcem-" + self.registration.scope + "-v") &&
          k !== cacheName
        )
          await caches.delete(k);
      await self.clients.claim();
    })(),
  );
self.onfetch = (e) => {
  if (
    e.request.method === "GET" &&
    new URL(e.request.url).origin === location.origin
  )
    e.respondWith(
      caches
        .open(cacheName)
        .then(
          async (c) =>
            (await c.match(e.request, { ignoreSearch: true })) ||
            fetch(e.request),
        ),
    );
};
