// ============================================================
// File:        sw.js
// Path:        client/src/app/sw.js
// Project:     Seasonal Entertainment
// Description: The site's service worker, only as far as installing the site and its one web
//              push need it (docs/CALLS.md, "Push when a call starts"; decided 2026-11-10): it
//              caches nothing and answers no request (no fetch handler: every page and API
//              answer comes from the network as without it). A push shows "<call title> has
//              started"; a click focuses a tab already on that call's page or opens it.
//              Registered for every visitor (client/src/app/serviceWorker.js); served from the
//              site's root as /sw.js, so its scope is the whole site. It is served as it is
//              (client/serviceWorkerPlugin.js), a classic script that cannot import the kit, so it
//              keeps its own path check, the same rule as the kit's isLocalPath.
// ============================================================

// A path starting with one "/", printable ASCII only (\x21-\x7e: no space, tab, newline or other
// control character), no backslash anywhere: "//evil.example", "/\evil.example" (which browsers
// read as "//evil.example"), "https://..." and "/<tab>/evil.example" would leave the site. The
// kit's rule (isLocalPath, src/localPath.ts); the worker cannot import it.
const LOCAL_PATH = /^\/(?![/\\])[\x21-\x5b\x5d-\x7e]*$/;
const localPathOr = (value, fallback) =>
  typeof value === 'string' && LOCAL_PATH.test(value) ? value : fallback;

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification('Seasonal Entertainment', {
      body: data.body,
      tag: data.tag,
      icon: '/icons/icon-192.png',
      data: { url: data.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Only a path of this site ("/calls/12"), never another address: the login's rule.
  const url = new URL(localPathOr(event.notification.data?.url, '/'), self.location.origin).href;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url === url);
      return open ? open.focus() : clients.openWindow(url);
    })
  );
});
