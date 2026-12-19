/* Slot expected-value tool - Service Worker
   Strategy: navigations are network-first (updates arrive immediately,
   cache is the offline fallback). Other same-origin GETs are
   stale-while-revalidate. Cross-origin requests (fonts etc.) pass through. */
var CACHE_NAME = "slot-tool-pwa-v1";
var INDEX_URL = new URL("index.html", self.registration.scope).href;
var CORE_ASSETS = [
  INDEX_URL,
  new URL("manifest.webmanifest", self.registration.scope).href,
  new URL("icon.svg", self.registration.scope).href,
  new URL("icon-maskable.svg", self.registration.scope).href
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME) return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(INDEX_URL, copy);
        });
        return response;
      }).catch(function () {
        return caches.match(INDEX_URL);
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        return cached;
      });
      return cached || network;
    })
  );
});
