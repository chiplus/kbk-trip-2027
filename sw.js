/* 離線用:把網站和圖片存在手機裡,沒網路也能打開。版本號跟著 index.html 的 ?v= 變。 */
const V = new URL(self.location).searchParams.get('v') || 'dev';
const CACHE = 'kbk-trip-' + V;
const COUPON_HOSTS = ['content.fun-japan.jp', 'resources.matcha-jp.com', 'livejapan.com'];
const FILES = ['./', 'index.html', 'css/style.css?v=' + V, 'js/data.js?v=' + V, 'js/geo.js?v=' + V, 'js/app.js?v=' + V,
  'img/machiya-parking-1.jpg', 'img/machiya-parking-2.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('kbk-trip-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (COUPON_HOSTS.includes(u.hostname)) { // 優惠券原圖:網頁已經存進 kbk-coupon,這裡只負責拿出來
    e.respondWith(caches.open('kbk-coupon').then(c => c.match(r.url, { ignoreVary: true })).then(hit => r.cache !== 'reload' && hit || fetch(r)));
    return;
  }
  if (u.origin !== location.origin) return;
  if (/\/(nearby|box)\//.test(u.pathname)) return; // 附近必買和收藏小方格是另外的網站,不要混進來
  if (r.mode === 'navigate') { // 有網路就拿最新的,沒網路用存好的
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); return res; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  })));
});
