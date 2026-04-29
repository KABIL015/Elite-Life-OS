const CACHE_NAME = 'elite-life-os-v2';
const ASSETS = [
  'index.html',
  'styles.css',
  'data.js',
  'app.js',
  'js/utils.js',
  'js/planManager.js',
  'js/plans.js',
  'js/notifications.js',
  'js/ai.js',
  'js/settings.js',
  'js/accounts.js',
  'js/sync.js',
  'assets/avatar-real.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  
  event.respondWith(
    caches.match(event.request).then(cached => {
      return cached || fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type !== 'basic') return response;
        const cloned = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, cloned));
        return response;
      }).catch(() => caches.match('index.html'));
    })
  );
});
