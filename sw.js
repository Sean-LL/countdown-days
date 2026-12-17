/* 倒数日 · Countdown Days — Service Worker
 *
 * 导航请求采用 stale-while-revalidate:优先回缓存(秒开 / 离线可用),
 * 后台拉取最新版本写入缓存,用户下次访问即用新版 —— 改版无需手动升缓存版本号。
 * 其余静态资源(图标 / 清单)cache-first。
 * 应用 CSS/JS 全部内联在 index.html 中,缓存该文件即为完整离线能力。
 * Cache Storage 按 origin 共享:同源下还部署着其他应用(如 quick_clip),
 * 激活时只清理本应用自己的旧缓存,不动其他应用的缓存。
 */

const CACHE_PREFIX = 'countdown-days-';
const CACHE = CACHE_PREFIX + 'v1';
const PRECACHE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    await Promise.all(
      (await caches.keys())
        .filter((k) => k !== CACHE && k.startsWith(CACHE_PREFIX))
        .map((k) => caches.delete(k))
    );
    await self.skipWaiting();
    await clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match('./index.html');
      const fetchNew = fetch(request).then((res) => {
        if (res.ok) cache.put('./index.html', res.clone());
        return res;
      }).catch(() => cached);
      return cached || fetchNew;
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  })());
});
