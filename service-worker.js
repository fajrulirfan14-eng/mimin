/* Service Worker — Teh Tarik Nusantara Admin
   - File app (html/js/css): NETWORK-FIRST (selalu versi terbaru, fallback cache kalau jaringan lemot/offline)
   - Library CDN (font, FontAwesome, Chart.js, Firebase SDK): CACHE-FIRST (URL-nya sudah berversi)
   - Gambar/ikon lokal: STALE-WHILE-REVALIDATE
   - Firestore/Auth/Storage/tile peta: TIDAK disentuh (langsung ke jaringan)
   Naikkan VERSION kalau mau paksa bersihkan cache lama. */
const VERSION = "ttn-admin-v2";
const APP_CACHE = VERSION + "-app";
const CDN_CACHE = VERSION + "-cdn";
const IMG_CACHE = VERSION + "-img";

const CDN_HOSTS = [
  "cdnjs.cloudflare.com", "cdn.jsdelivr.net", "unpkg.com",
  "fonts.googleapis.com", "fonts.gstatic.com", "www.gstatic.com"
];
const NEVER_CACHE_HOSTS = [
  "firestore.googleapis.com", "identitytoolkit.googleapis.com", "securetoken.googleapis.com",
  "firebasestorage.googleapis.com", "storage.googleapis.com", "www.googleapis.com",
  "tile.openstreetmap.org", "maps.googleapis.com"
];
const NETWORK_TIMEOUT = 4000;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keep = [APP_CACHE, CDN_CACHE, IMG_CACHE];
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => !keep.includes(k)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms)); }

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await Promise.race([fetch(req), timeout(NETWORK_TIMEOUT)]);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: false }) || await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    return fetch(req); // coba lagi tanpa timeout
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(res => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  return hit || (await fresh) || Response.error();
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol)) return;
  if (NEVER_CACHE_HOSTS.includes(url.hostname)) return;

  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(cacheFirst(req, CDN_CACHE));
    return;
  }
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  if (/\.(png|jpg|jpeg|webp|gif|svg|ico|woff2?)$/i.test(path)) {
    e.respondWith(staleWhileRevalidate(req, IMG_CACHE));
    return;
  }
  if (req.mode === "navigate" || /\.(html|js|css|json)$/i.test(path) || path === "/") {
    e.respondWith(networkFirst(req, APP_CACHE));
  }
});
