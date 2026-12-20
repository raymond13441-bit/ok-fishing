// Service worker: keeps the app shell and data on the phone so saved lakes,
// tips and sources still open with no signal (common at Broken Bow, Tenkiller, Kaw).
// Strategy: network first (always fresh when online), cache as the fallback.
// The big waters file and photos are cached the first time they are used.
// Map tiles, weather and community posts are NOT cached here (they need signal,
// and OpenStreetMap's tile policy discourages bulk offline downloads).
const CACHE = "okf-v6";
const SHELL = [
  "./", "index.html", "styles.css", "data.js", "js/config.js", "images/robbersCave-480.jpg",
  // App modules (keep this list in step with the files in js/)
  "js/main.js", "js/icons.js", "js/state.js", "js/data-utils.js", "js/weather.js", "js/map.js", "js/radar.js", "js/community.js",
  "js/ui/blocks.js", "js/ui/today.js", "js/ui/sheet.js", "js/ui/species.js", "js/ui/trip.js", "js/ui/toast.js",
  "manifest.webmanifest", "icon.svg", "data/outlines.json",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "vendor/markercluster/leaflet.markercluster.js", "vendor/markercluster/MarkerCluster.css", "vendor/markercluster/MarkerCluster.Default.css"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // only our own files
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
