const root = new URL('./', self.location.href);
const url = path => new URL(path, root).href;
const prefix = 'movepilot-shell:' + root.pathname + ':';
const version = prefix + 'v5';
const assets = ['','app.js','styles.css','html2pdf.bundle.min.js','offline.js','sharepoint.js','manifest.webmanifest','icon-arrow-192.png','icon-arrow-512.png','Fonts/Inter-Black.woff2','Fonts/Inter-Bold.woff2','Fonts/Inter-Regular.woff2'].map(url);
const shell = root.href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const bucket = await caches.open(version);
    await bucket.addAll(assets.map(asset => new Request(asset, {cache:'reload', redirect:'error'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const launch = request.mode === 'navigate' && (request.url === root.href || request.url === url('index.html'));
  if (!launch && !assets.includes(request.url)) return;
  event.respondWith((async () => {
    const bucket = await caches.open(version);
    const target = launch ? shell : request.url;
    return (await bucket.match(target)) || fetch(request);
  })());
});
self.addEventListener('message', event => {
  if (event.data !== 'check-offline-ready' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const bucket = await caches.open(version);
    const ready = (await Promise.all(assets.map(asset => bucket.match(asset)))).every(Boolean);
    event.ports[0].postMessage(ready);
  })());
});
