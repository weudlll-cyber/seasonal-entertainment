// ============================================================
// File:        serviceWorkerClick.test.js
// Path:        client/src/app/serviceWorkerClick.test.js
// Project:     Seasonal Entertainment
// Description: The service worker's notification click (/sw.js, as the site serves it): it
//              opens only a path of this site, by the rule of the kit's isLocalPath (the worker
//              cannot import it, so it holds a copy: every case below must go the way the kit's
//              function says), so "/\evil.example" and "//evil.example" open the site's start
//              page instead.
// ============================================================

import { isLocalPath } from '@seasonal/kit';
import { describe, expect, it, vi } from 'vitest';
import { serviceWorkerSource } from '../../serviceWorkerPlugin.js';

const ORIGIN = 'https://site.example';

// Runs the worker's script with a stand-in `self` and `clients`; returns the click's target.
async function clickTarget(url) {
  const listeners = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, listener) => (listeners[type] = listener),
  };
  const clients = { matchAll: async () => [], openWindow: vi.fn() };
  new Function('self', 'clients', serviceWorkerSource())(self, clients);
  let done;
  listeners.notificationclick({
    notification: { close: () => {}, data: { url } },
    waitUntil: (promise) => (done = promise),
  });
  await done;
  return clients.openWindow.mock.calls[0][0];
}

describe('a click on the "has started" notification', () => {
  it("opens the call's page", async () => {
    expect(await clickTarget('/calls/12')).toBe(`${ORIGIN}/calls/12`);
  });

  it.each(['/\\evil.example', '//evil.example', 'https://evil.example/', 5])(
    'never leaves the site: %s opens the start page',
    async (url) => {
      expect(await clickTarget(url)).toBe(`${ORIGIN}/`);
    }
  );

  // The worker's copy of the rule against the kit's own, on what a URL parser or a browser would
  // turn into another host: a tab or newline it drops, a backslash it reads as a slash, a space,
  // a non-ASCII character.
  it.each([
    '/account',
    '/chat?room=general',
    '/embed-login?origin=https%3A%2F%2Fgame.example',
    '/a\\b',
    '/\t/evil.example',
    '/\n/evil.example',
    '/\r/evil.example',
    '/ /evil.example',
    '/café',
    'account',
    '',
  ])('treats %j as the kit does', async (url) => {
    const target = await clickTarget(url);
    expect(target).toBe(isLocalPath(url) ? `${ORIGIN}${url}` : `${ORIGIN}/`);
  });
});
