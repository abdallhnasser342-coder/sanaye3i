/* صنايعي — service worker */
var CACHE = 'san-v5';
var SHELL = ['./','./index.html','./styles.css','./app.js','./data.js','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  /* بيانات الصنايعية: هات من الشبكة وحدّث الكاش، ولو مفيش نت هات آخر نسخة */
  if (url.hostname.indexOf('supabase.co') >= 0) {
    if (url.pathname.indexOf('/rest/v1/san_craftsmen') === 0) {
      e.respondWith(fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); });
        return res;
      }).catch(function(){ return caches.match(req).then(function(hit){ return hit || Response.error(); }); }));
    }
    return;
  }
  if (url.origin !== location.origin) return;

  /* ملفات الكود: هات من الشبكة الأول عشان أي تحديث يبان فورًا، والكاش احتياطي */
  var netFirst = /(\/index\.html|\/app\.js|\/data\.js|\/config\.js|\/styles\.css)$/.test(url.pathname) || /\/$/.test(url.pathname);
  if (netFirst) {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match('./index.html'); });
    }));
    return;
  }

  /* باقي الملفات: من الكاش بسرعة وحدّثه في الخلفية */
  e.respondWith(caches.match(req).then(function(hit){
    var net = fetch(req).then(function(res){
      if (res && res.status === 200 && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); });
      }
      return res;
    }).catch(function(){ return hit || caches.match('./index.html'); });
    return hit || net;
  }));
});
