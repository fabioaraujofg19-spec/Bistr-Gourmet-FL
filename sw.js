/* Bistro Gourmet - service worker 20261226
   NUNCA cacheia Firebase/Firestore/pedidos nem POST: pedido e status
   sempre vem da rede; offline, o cardapio abre do cache e o pedido
   fica na fila do aparelho. NUNCA apaga armazenamento local. */
'use strict';
var CACHE = 'bistro-20261226-11';
var NUCLEO = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
var NUNCA_CACHEAR = ['firestore.googleapis.com', 'firebaseio.com',
  'identitytoolkit.googleapis.com', 'securetoken.googleapis.com',
  'wa.me', 'api.whatsapp.com'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(NUCLEO.map(function (u) {
      return c.add(u).catch(function () { /* item ausente nao trava */ });
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (n) {
      return n.indexOf('bistro-') === 0 && n !== CACHE;
    }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
function podeCachear(url) {
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') return false;
  for (var i = 0; i < NUNCA_CACHEAR.length; i++) {
    if (url.hostname.indexOf(NUNCA_CACHEAR[i]) !== -1) return false;
  }
  if (/firestore|orders|waiterCalls/i.test(url.pathname + url.search)) return false;
  return true;
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (!podeCachear(url)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (resp) {
      if (resp && resp.ok) {
        var copia = resp.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copia); });
      }
      return resp;
    }).catch(function () {
      return caches.match('./index.html', { ignoreSearch: true })
        .then(function (r) { return r || caches.match('./', { ignoreSearch: true }); });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (guardado) {
    var rede = fetch(req).then(function (resp) {
      if (resp && (resp.ok || resp.type === 'opaque')) {
        var copia = resp.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copia); });
      }
      return resp;
    }).catch(function () { return guardado; });
    return guardado || rede;
  }));
});
