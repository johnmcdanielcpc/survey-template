/* Offline: keep the whole app on the device. The name and version come from app-config.js:
   bump APP_CONFIG.version there whenever you publish a change. */
importScripts('./app-config.js');
const APP_ID = self.APP_CONFIG.id;
const VERSION = APP_ID + '-' + self.APP_CONFIG.version;
const ASSETS = [
  './', './index.html', './app-config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  './form.js', './js/db.js', './js/core.js', './js/photos.js', './js/backup.js', './js/ui.js', './js/pdf.js', './js/excel.js', './js/sync.js', './js/app.js',
  './lib/jspdf.umd.min.js', './lib/exceljs.min.js',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith(APP_ID + '-')   /* only this app's own old copies */).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;   // uploads go straight to the network
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return fetch(req);
    })
  );
});
