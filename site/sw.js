const CACHE_VERSION = "bajo-mexico-v3";
const CACHE_PREFIX = "bajo-mexico-";
const PRECACHE = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./js/app.js",
  "./js/data.js",
  "./js/i18n.js",
  "./js/scene.js",
  "./js/story.js",
  "./js/visibility.js",
  "./vendor/three.module.min.js",
  "./assets/inter-latin-var.woff2",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./data/scene.json",
  "./data/events.json",
  "./data/layers.json",
  "./data/mechs.json",
  "./data/mechs.png",
  "./data/ruptures.json",
  "./data/rupture_us2000ahv0.json",
  "./data/rupture_us2000ar20.json",
  "./data/rupture_us2000d3km.json",
  "./data/rupture_us6000ah9t.json",
  "./data/rupture_us7000f93v.json",
  "./data/rupture_us7000i9bw.json",
  "./data/rupture_usb000pq41.json",
  "./data/rupture_usp000bnyr.json",
  "./data/rupture_usp000jghj.json",
  "./data/pager.json",
  "./data/history1985.json",
  "./data/eruptions.json",
  "./data/shakemaps.json",
  "./data/shakemaps.bin",
  "./data/shakemaps_contours.json",
  "./data/quakes.bin",
  "./data/slab.bin",
  "./data/slab_thk.bin",
  "./data/terrain.bin",
];

async function cachePut(key, res) {
  try {
    const cache = await caches.open(CACHE_VERSION);
    await cache.put(key, res);
  } catch { /* cache no disponible o respuesta no cacheable */ }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_VERSION).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with cache fallback so deployments never leave mixed old/new assets.
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) await cachePut("./index.html", res.clone());
        return res;
      } catch {
        return (await caches.match("./index.html")) || (await caches.match("./")) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.type === "basic") await cachePut(req, res.clone());
      return res;
    } catch {
      return (await caches.match(req)) || Response.error();
    }
  })());
});
