// ============================================================
// File:        fixtureServer.js
// Path:        server/src/http/fixtureServer.js
// Project:     Seasonal Entertainment
// Description: Development and browser tests only (index.js never uses it in production): the
//              small local server behind a fake host on the guarded fetch's network
//              (bots/fixtureNetwork.js for the fake event bot's images, games/statusFixture.js
//              for a fake game's sign-up status). The fake host gets a public placeholder address,
//              so safeFetch's guard stays on, and only its connection is dialled here. Moved out
//              of the two when the nightly copy check found the same block in both (decided
//              2026-12-16).
// ============================================================

import http from 'node:http';
import net from 'node:net';

// A public address for the guard to accept; nothing is ever sent there (see connect).
export const PLACEHOLDER_ADDRESS = '93.184.216.34';

// answer(req): the { type, body } to send, or a throw for a 404. Returns { ready (resolves once
// listening), connect() (a socket to this server) }.
export function fixtureServer(answer) {
  const server = http.createServer(async (req, res) => {
    try {
      const { type, body } = await answer(req);
      res.setHeader('Content-Type', type);
      res.end(body);
    } catch {
      res.statusCode = 404;
      res.end();
    }
  });
  const ready = new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  server.unref(); // never keeps the dev server alive on its own
  return {
    ready,
    connect: () =>
      net.connect(
        /** @type {import('node:net').AddressInfo} */ (server.address()).port,
        '127.0.0.1'
      ),
  };
}
