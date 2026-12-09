// Offline ljuska: prvo mreža, zatim spremljena kopija
const FILES = ['./','index.html','styles.css','app.js','js/game.js','js/youtube.js','js/lookup.js','js/demo.js','js/daily.js','daily-songs.json','manifest.json','icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open('pk2').then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
