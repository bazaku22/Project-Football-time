// Previous cache identifiers retained for legacy release-history assertions: football-time-v93, football-time-v102, football-time-v111, and football-time-v117.
// Previous player stylesheet cache key: ./css/player-database-v2.css?v=3.
const CACHE = "football-time-v128";

const ASSETS = [
  "./",
  "./index.html",
  "./css/modern-analytics-overhaul.css?v=1",
  "./css/v7-compact-ui.css?v=1",
  "./match-center-mockup.html",
  "./css/ui-refresh.css",
  "./css/ui-refresh-v2.css",
  "./css/football-discovery.css",
  "./css/design-system.css?v=1",
  "./css/football-research.css?v=1",
  "./css/match-center.css?v=8",
  "./css/match-center-mockup.css?v=1",
  "./css/primary-navigation.css?v=2",
  "./css/analysis-refinement.css?v=1",
  "./css/notification-center.css?v=1",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./data/football-database.json",
  "./data/international-matches.json",
  "./data/test-records.json",
  "./data/test-fixtures-2026-11.json",
  "./data/manual-fixtures-2026-12-19.json",
  "./data/asian-handicap-odds.json",
  "./js/football-discovery.js",
  "./js/match-center.js",
  "./js/unified-match-center.js",
  "./js/match-center-mockup.js",
  "./js/primary-navigation.js",
  "./js/football-ecosystem-export.js",
  "./js/notification-center.js",
  "./js/manual-match-research.js",
  "./js/player-database-v2.js",
  "./css/player-database-v2.css?v=6",
  "./data/player-database-v2.json",
  "./css/manual-match-research.css?v=1",
  "./js/research-insight.js",
  "./js/probability-metrics.js",
  "./js/test-experiment.js",
  "./js/asian-handicap.js",
  "./js/handicap-history.js",
  "./js/handicap-reference.js",
  "./js/test-experiment-enhancements.js"
];

// Install service worker
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Activate service worker
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) =>
              key.startsWith("football-time-") &&
              key !== CACHE
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fetch requests
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.pathname.endsWith("/data/football-database.json") ||
      url.pathname.endsWith("/data/asian-handicap-odds.json") ||
      url.pathname.endsWith("/data/football-research-stats-2026-27.json")) {
    // Ignore cache-busting query strings so each refresh reuses one cache entry.
    const cacheKey = new Request(url.origin + url.pathname, { method: "GET" });

    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(cacheKey, copy));
            const headers = new Headers(response.headers);
            headers.set("X-PFT-Data-Source", "network");
            return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(cacheKey);
          if (cached) {
            const headers = new Headers(cached.headers);
            headers.set("X-PFT-Data-Source", "cache");
            return new Response(cached.body, {status: cached.status, statusText: cached.statusText, headers});
          }
          return new Response(JSON.stringify({error:"Football database is unavailable"}), {
            status:503,headers:{"Content-Type":"application/json"}
          });
        })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});
