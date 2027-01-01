// ============================================================
// File:        settings.mjs
// Path:        scripts/pictures/settings.mjs
// Project:     Seasonal Entertainment
// Description: What the picture scripts share: the demo folder, its ports and environment, the
//              output folders, the windows pictures are taken in and the made-up members. The
//              review pictures (review.mjs) set SE_PICTURES_PORT, _DEMO, _OUT and _WINDOWS to run
//              apart from the picture run: unset, everything is the picture run's own.
// ============================================================

import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.join(import.meta.dirname, '..', '..');
export const DEMO = process.env.SE_PICTURES_DEMO ?? path.join(ROOT, 'data', 'pictures-demo');
export const OUTPUT = process.env.SE_PICTURES_OUT ?? path.join(ROOT, 'reports', 'pictures');
// The runs' findings (findings.mjs): outside OUTPUT, which every run empties.
export const DATA = path.join(ROOT, 'reports', 'pictures-data');
// The pages' port; the API and the call server follow it (the picture run's own: 3801 and 7885).
const PAGES = Number(process.env.SE_PICTURES_PORT ?? 5381);
// Pages, API and call server of a run on pages port `pages` (reviewArgs.mjs checks the same ones).
export const portsFor = (pages) =>
  pages === 5381 ? [5381, 3801, 7885] : [pages, pages + 1, pages + 2];
export const [, API, CALLS] = portsFor(PAGES);
export const ORIGIN = `http://localhost:${PAGES}`;
export const BOT_DIR = path.join(DEMO, 'bots');
// The instant every data time of a run on GitHub stands at (SE_PICTURES_NOW, ISO text, the same
// for both sides of a comparison): what the seed and the fixtures take for "now". Unset, the
// real time.
export const NOW = process.env.SE_PICTURES_NOW ? Date.parse(process.env.SE_PICTURES_NOW) : null;
// The browser reads this much after NOW: after every time the seed wrote.
export const BROWSER_AFTER = 5 * 60_000;
const CLOCK = pathToFileURL(path.join(import.meta.dirname, 'clock.mjs')).href;
const withClock = (options = '') =>
  options.includes(CLOCK) ? options : `${options} --import ${CLOCK}`.trim();

// The client e2e helpers the seed reuses keep their database at SE_E2E_DIR/e2e.db.
export function demoEnv() {
  return {
    ...process.env,
    // The shifted clock (clock.mjs) in every Node process the demo site starts.
    ...(process.env.SE_PICTURES_SHIFT && { NODE_OPTIONS: withClock(process.env.NODE_OPTIONS) }),
    SE_E2E_DIR: DEMO,
    DATABASE_PATH: path.join(DEMO, 'e2e.db'),
    MEDIA_DIR: path.join(DEMO, 'media'),
    BOT_FIXTURE_DIR: BOT_DIR,
    PRICE_BOT_DB: path.join(BOT_DIR, 'snapshots.db'),
    EVENT_BOT_DB: path.join(BOT_DIR, 'stannouncebot.db'),
    PRICE_BOT_MINING_RATES: path.join(BOT_DIR, 'mining_rates.json'),
    PORT: String(API),
    CLIENT_PORT: String(PAGES),
    API_ORIGIN: `http://127.0.0.1:${API}`,
    BOOTSTRAP_TOKEN: 'e2e-bootstrap-token',
    CALLS_DEV_PORT: String(CALLS),
    CALLS_URL: `ws://127.0.0.1:${CALLS}`,
    CALLS_API_KEY: 'devkey',
    CALLS_API_SECRET: 'secret',
    API_READS_PER_MINUTE: '100000',
    BOT_READS_PER_MINUTE: '100000',
  };
}

// The check's windows (CLAUDE.md, own rule 6): two at Windows 150 %, and a phone; d is a larger
// phone at the scale of Android's 2.625. The letter names a window on the review command's line
// (review.mjs).
export const ALL_WINDOWS = [
  { letter: 'a', name: '1280x630', width: 1280, height: 630, scale: 1.5 },
  { letter: 'b', name: '1279x663', width: 1279, height: 663, scale: 1.5 },
  { letter: 'c', name: '390x844', width: 390, height: 844, scale: 1.5, phone: true },
  { letter: 'd', name: '412x915', width: 412, height: 915, scale: 2.625, phone: true },
];
const LETTERS = process.env.SE_PICTURES_WINDOWS?.split(',');
// SE_PICTURES_THEMES (light,dark): each window once per theme, its folder named with it (the
// browser's colour scheme, the site follows it while no choice is stored). SE_PICTURES_FONT: the
// root font size as a factor of the browser's default (1.3 is a large-font setting).
const THEMES = process.env.SE_PICTURES_THEMES?.split(',') ?? [null];
export const FONT_SCALE = Number(process.env.SE_PICTURES_FONT ?? 1);
export const WINDOWS = ALL_WINDOWS.filter(
  (window) => !LETTERS || LETTERS.includes(window.letter)
).flatMap((window) =>
  THEMES.map((theme) => (theme ? { ...window, name: `${window.name}-${theme}`, theme } : window))
);

// Made-up members. The first is the signed-in viewer; the longest allowed name is 24 characters.
export const VIEWER = 'Maximiliana_Quartermaine';
export const MEMBERS = [
  VIEWER,
  'WWWWWWWWWWWWWWWWWWWWWWWW',
  'Bartholomew.Featherstone',
  'Persephone-Vandersloot22',
  'Mia',
  'kofi_1',
  'RosaLind',
  'tom-the-second',
];
