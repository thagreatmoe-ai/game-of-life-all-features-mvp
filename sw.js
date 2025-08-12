
self.addEventListener('install', e => {
  e.waitUntil(caches.open('gol-v4').then(cache => cache.addAll([
    './','./index.html','./style.css','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'
  ])));
});
self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
