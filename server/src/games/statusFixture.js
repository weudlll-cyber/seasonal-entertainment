// ============================================================
// File:        statusFixture.js
// Path:        server/src/games/statusFixture.js
// Project:     Seasonal Entertainment
// Description: Development and browser tests only (index.js never uses it in production): a
//              fake game sign-up status (docs/OPEN-ROUNDS.md, "Trying it locally"). The reserved
//              host status.games.test (".test" never resolves on the real internet) answers every
//              path with the file FIXTURE_FILE beside the database, as JSON, read anew on each
//              request (404 while it does not exist); every other host goes to the real
//              internet. safeFetch's guard stays on: the fake host gets a public placeholder
//              address and only its connection is dialled locally, as bots/fixtureNetwork.js does
//              for the fake event bot's images. scripts/dev-game-status.mjs switches it on and off.
// ============================================================

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DEV_TEST_GAME } from '@seasonal-entertainment/shared/gameRules.js';
import { PLACEHOLDER_ADDRESS, fixtureServer } from '../http/fixtureServer.js';

export const FIXTURE_STATUS_HOST = DEV_TEST_GAME.statusHost;
export const FIXTURE_FILE = 'game-status-fixture.json';

// dir: the folder holding FIXTURE_FILE (the database's); internet: the network every other
// host goes to (chat/mount.js's internetNetwork, the guarded fetch's real one).
export function gameStatusFixtureNetwork(dir, internet) {
  const local = fixtureServer(async () => ({
    type: 'application/json',
    body: await readFile(path.join(dir, FIXTURE_FILE)),
  }));
  return {
    resolve: async (host) => {
      if (host !== FIXTURE_STATUS_HOST) return internet.resolve(host);
      await local.ready;
      return [PLACEHOLDER_ADDRESS];
    },
    // The placeholder address is the fake host's; every other address is a real one.
    connect: (target) =>
      target.address === PLACEHOLDER_ADDRESS && target.servername === FIXTURE_STATUS_HOST
        ? local.connect()
        : internet.connect(target),
  };
}
