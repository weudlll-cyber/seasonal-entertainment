// ============================================================
// File:        fixtureNetwork.js
// Path:        server/src/bots/fixtureNetwork.js
// Project:     Seasonal Entertainment
// Description: Development only (index.js never uses it in production): the network the event
//              images are fetched through when the event bot is the fake fixture
//              (server/src/bots/fixtures.js). The fixture's images live under the reserved host
//              images.bot-fixtures.test (".test" never resolves on the real internet); that host
//              is answered by a small local file server, and no other host is reached at all.
//              safeFetch's guard stays on: the fixture host gets a public placeholder address,
//              and only its connection is dialled locally — the same technique as the
//              link-preview tests (server/test/helpers/previewNet.js).
// ============================================================

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PLACEHOLDER_ADDRESS, fixtureServer } from '../http/fixtureServer.js';

const FIXTURE_IMAGE_HOST = 'images.bot-fixtures.test';
const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

// dir: the folder holding the fixture's image files (flat; names only, no paths).
export function fixtureImageNetwork(dir) {
  const local = fixtureServer(async (req) => {
    const match = /^\/([a-z0-9-]+)\.(png|jpg|webp)$/.exec(req.url);
    if (!match) throw new Error('not a fixture image');
    return {
      type: TYPES[match[2]],
      body: await readFile(path.join(dir, `${match[1]}.${match[2]}`)),
    };
  });
  return {
    resolve: async (host) => {
      if (host !== FIXTURE_IMAGE_HOST) throw new Error(`not the fixture's image host: ${host}`);
      await local.ready;
      return [PLACEHOLDER_ADDRESS];
    },
    // Only the fixture host gets this far: its connection goes to the local file server.
    connect: local.connect,
  };
}
