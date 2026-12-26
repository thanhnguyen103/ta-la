// Chạy `npm run bump` trước mỗi lần đăng để tăng số này và số ở sảnh, nếu không máy đã cài sẽ giữ bản cũ.
const CACHE = 'tala-29'
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'game.js', 'ai.js', 'talk.js', 'sound.js', 'faces.js', 'book.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png']

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tala-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r ?? fetch(e.request)))
})
