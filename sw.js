/* 필라노트 서비스워커
   - 앱 화면(index.html)은 네트워크 우선 → 온라인이면 항상 최신, 오프라인이면 캐시로 열림
   - 아이콘·매니페스트는 캐시 우선
   - 같은 출처가 아닌 요청(접속 로그 비콘 등)은 그대로 통과시킴 */
const CACHE = 'pilanote-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;   // 외부(로그 비콘 등)는 브라우저 네트워크로 그대로

  const isNav = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (isNav) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          try {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./index.html', copy));
          } catch (err) { /* noop */ }
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        try {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
        } catch (err) { /* noop */ }
        return res;
      });
    })
  );
});
