const cacheName = 'ishare-v4'
const offlineCacheName = 'ishare-offline-v4'
const maxOfflineEntries = 50
const appShell = ['/', '/manifest.webmanifest', '/icons/ishare.svg']
const modelHosts = new Set(['storage.googleapis.com', 'cdn.jsdelivr.net'])

async function pruneOfflineCache() {
  try {
    const cache = await caches.open(offlineCacheName)
    const keys = await cache.keys()
    if (keys.length > maxOfflineEntries) {
      const excess = keys.slice(0, keys.length - maxOfflineEntries)
      await Promise.all(excess.map((req) => cache.delete(req)))
    }
  } catch {
    // Ignore cache prune errors
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(appShell)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== cacheName && key !== offlineCacheName).map((key) => caches.delete(key))),
      )
      .then(() => pruneOfflineCache()),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.pathname.startsWith('/api/lessons')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(offlineCacheName).then((cache) => {
              cache.put(event.request, copy).then(() => pruneOfflineCache())
            })
          }
          return response
        })
        .catch(() => caches.match(event.request)),
    )
    return
  }

  if (url.pathname.startsWith('/api/')) return

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone()
          caches.open(cacheName).then((cache) => cache.put('/', copy))
          return response
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  if (url.origin === self.location.origin || modelHosts.has(url.hostname)) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((response) => {
            if (response.ok || response.type === 'opaque') {
              const copy = response.clone()
              caches.open(cacheName).then((cache) => cache.put(event.request, copy))
            }
            return response
          }),
      ),
    )
  }
})

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {}
  const title = data.title || 'Keep your ISL streak alive! 👋'
  const options = {
    body: data.body || 'Practice just one sign today to maintain your daily learning streak.',
    icon: '/icons/ishare.svg',
    badge: '/icons/ishare.svg',
    data: { url: '/app/practice' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url || '/app/practice'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && 'focus' in client) return client.focus()
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl)
    }),
  )
})
