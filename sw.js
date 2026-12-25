self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open("shiloh-v1").then((c) => c.addAll(["index.html", "style.css", "app.js"]))
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || e.request.url.includes("supabase.co")) return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});