var CACHE = 'ajandam-v4';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  // Yalnızca kendi adresimizdeki GET isteklerine dokun.
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Sayfa açılışı: önce ağ (güncel sürüm), internet yoksa önbellekteki index.html.
  if (e.request.mode === 'navigate') {
    var shellUrl = new URL('index.html', self.registration.scope).href;
    var rootUrl = new URL('./', self.registration.scope).href;
    var isShell = e.request.url === shellUrl || e.request.url === rootUrl;
    e.respondWith(
      fetch(e.request).then(function (res) {
        var type = res && res.headers.get('content-type') || '';
        // Yalnızca gerçek ana sayfa, başarılı, yönlendirmesiz ve HTML ise kaydet.
        if (isShell && res.ok && res.type === 'basic' && !res.redirected && type.indexOf('text/html') === 0) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(shellUrl, copy); });
        }
        return res;
      }).catch(function () { return isShell ? caches.match(shellUrl) : new Response('', { status: 504 }); })
    );
    return;
  }

  // Diğer dosyalar: önbellek önce; yalnızca başarılı, aynı kaynaktan gelen yanıtlar saklanır.
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      });
    })
  );
});
