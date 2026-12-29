const CACHE='activate-tracker-v14-14-34';
const ASSETS=[
  './',
  'index.html',
  'style.css?v=1418',
  'typography-v1412.css?v=1412',
  'levels-accordion-v1412.js?v=1412',
  'config.js?v=1410','app.js?v=1434','toc-totals.js?v=1','annual-venue-board.js?v=1','toc-totals.css?v=3',
  'badges.json','rooms.json','manifest.webmanifest',
  'icon-192.png?v=131','icon-512.png?v=131','icon-maskable-512.png?v=131','favicon-64.png?v=131',
  'icons/home.svg?v=1386','icons/badges.svg?v=1386','icons/levels.svg?v=1386','icons/competitive.svg?v=1386','icons/locations.svg?v=1386','icons/stats.svg?v=1386','icons/settings.svg?v=1386','icons/menu.svg','icons/more.svg','icons/backup.svg','icons/restore.svg',
  'icons/header/home.svg?v=1386','icons/header/badges.svg?v=1386','icons/header/levels.svg?v=1386','icons/header/competitive.svg?v=1386','icons/header/locations.svg?v=1386','icons/header/stats.svg?v=1386','icons/header/settings.svg?v=1386','icons/header/menu.svg'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("activate-tracker-") && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  // API responses are player data; never cache/fallback to an old annual year.
  if(url.pathname.startsWith('/api/public/activate/')){
    event.respondWith(fetch(event.request,{cache:'no-store'}));return;
  }
  const isArtwork = /\.(png|jpg|jpeg|webp)$/i.test(url.pathname);

  if (isArtwork) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(event.request,{cache:'no-store'});
        const cache = await caches.open(CACHE);
        cache.put(event.request, fresh.clone());
        return fresh;
      } catch (err) {
        return (await caches.match(event.request)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const fresh = await fetch(event.request,{cache:'no-store'});
      const cache = await caches.open(CACHE);
      cache.put(event.request, fresh.clone());
      return fresh;
    } catch (err) {
      return (await caches.match(event.request)) || Response.error();
    }
  })());
});
