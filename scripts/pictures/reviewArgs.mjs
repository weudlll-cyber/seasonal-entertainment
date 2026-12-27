// ============================================================
// File:        reviewArgs.mjs
// Path:        scripts/pictures/reviewArgs.mjs
// Project:     Seasonal Entertainment
// Description: The command line of the review pictures (review.mjs; docs/HOW-TO-CHECK.md,
//              "Review pictures for the kit"): --kit <folder|tarball>, --screens <names|all>,
//              --windows <a,b,c>, --out <folder> and --port <n>. Checked here, before anything
//              starts: a wrong window letter or a port that belongs to a running dev site or
//              browser test ends the command with the reason.
// ============================================================

import {
  CALLS_PORT,
  DEV_PROXY_PORT,
  DISCORD_SERVER_PORT,
  FAKE_DISCORD_PORT,
  SERVER_PORT,
} from '../../client/e2e/ports.js';
import { ALL_WINDOWS, portsFor } from './settings.mjs';

// The ports of this project's dev site (pages 5380, API 3800, calls 7880 and the two after it) and
// of the browser tests (client/e2e/ports.js; 5391 is the other pages port the tests are moved
// to): never the review's. The picture run's own (5381, 3801, 7885) stay free for it.
const NOT_FREE = new Set([
  3800,
  5380,
  5391,
  7880,
  7881,
  7882,
  SERVER_PORT,
  DEV_PROXY_PORT,
  DISCORD_SERVER_PORT,
  FAKE_DISCORD_PORT,
  CALLS_PORT,
  CALLS_PORT + 1,
  CALLS_PORT + 2,
]);

const VALUE_FLAGS = ['--kit', '--screens', '--windows', '--out', '--port'];

export function parseReviewArgs(argv) {
  const given = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!VALUE_FLAGS.includes(argv[i]) || argv[i + 1] === undefined) {
      throw new Error(`unknown or incomplete option ${argv[i]} (${VALUE_FLAGS.join(', ')})`);
    }
    given[argv[i].slice(2)] = argv[i + 1];
  }
  if (!given.out) throw new Error('--out <folder> is required');
  const letters = given.windows ? given.windows.split(',') : ALL_WINDOWS.map((w) => w.letter);
  for (const letter of letters) {
    if (!ALL_WINDOWS.some((w) => w.letter === letter)) {
      throw new Error(
        `no window "${letter}": ${ALL_WINDOWS.map((w) => `${w.letter} ${w.name}`).join(', ')}`
      );
    }
  }
  const port = given.port === undefined ? 5381 : Number(given.port);
  const ports = portsFor(port);
  if (!Number.isInteger(port) || ports.some((p) => p < 1024 || p > 65535 || NOT_FREE.has(p))) {
    throw new Error(
      `--port ${given.port}: 1024 to 65535, and ${ports.join(', ')} must not be a dev or test port`
    );
  }
  return {
    kit: given.kit,
    screens: !given.screens || given.screens === 'all' ? [] : given.screens.split(','),
    windows: letters,
    out: given.out,
    port,
    ports,
  };
}
