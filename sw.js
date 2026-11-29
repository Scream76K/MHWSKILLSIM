'use strict';
// Retire the old worker at this scope only. Never write to storage or intercept a request.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  try { await self.clients.claim(); }
  finally { await self.registration.unregister(); }
})()));
