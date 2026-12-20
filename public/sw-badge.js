// Service Worker companion for Central Mall App Badging on background updates
self.addEventListener('install', () => {
  // If an older service worker already controls clients, notify the OS app badge
  // that a new Central Mall app update (with the new icon & v2.1 release) is waiting.
  if (self.registration && self.registration.active) {
    try {
      if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
        self.navigator.setAppBadge(1).catch(() => {});
      }
    } catch {
      // Ignore if Badging API is unsupported in this browser context
    }
  }
});

self.addEventListener('activate', () => {
  // Notify any open windows that the new version is active
  self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    for (const client of clients) {
      client.postMessage({ type: 'CENTRAL_MALL_SW_ACTIVATED', version: '2.1.0' });
    }
  }).catch(() => {});
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SET_APP_BADGE') {
    const count = typeof event.data.count === 'number' ? event.data.count : 1;
    try {
      if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
        self.navigator.setAppBadge(count).catch(() => {});
      }
    } catch {}
  } else if (event.data.type === 'CLEAR_APP_BADGE') {
    try {
      if (self.navigator && typeof self.navigator.clearAppBadge === 'function') {
        self.navigator.clearAppBadge().catch(() => {});
      }
    } catch {}
  }
});
