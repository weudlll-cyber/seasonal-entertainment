// ============================================================
// File:        settings.mjs
// Path:        scripts/pictures/settings.mjs
// Project:     Seasonal Entertainment
// Description: What the picture scripts share: the demo folder, its ports and environment, the
//              output folders, the windows pictures are taken in and the made-up members.
// ============================================================

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DEMO = path.join(ROOT, 'data', 'pictures-demo');
export const OUTPUT = path.join(ROOT, 'reports', 'pictures');
// The runs' findings (findings.mjs): outside OUTPUT, which every run empties.
export const DATA = path.join(ROOT, 'reports', 'pictures-data');
export const ORIGIN = 'http://localhost:5381';
export const BOT_DIR = path.join(DEMO, 'bots');

// The client e2e helpers the seed reuses keep their database at SE_E2E_DIR/e2e.db.
export function demoEnv() {
  return {
    ...process.env,
    SE_E2E_DIR: DEMO,
    DATABASE_PATH: path.join(DEMO, 'e2e.db'),
    MEDIA_DIR: path.join(DEMO, 'media'),
    BOT_FIXTURE_DIR: BOT_DIR,
    PRICE_BOT_DB: path.join(BOT_DIR, 'snapshots.db'),
    EVENT_BOT_DB: path.join(BOT_DIR, 'stannouncebot.db'),
    PRICE_BOT_MINING_RATES: path.join(BOT_DIR, 'mining_rates.json'),
    PORT: '3801',
    CLIENT_PORT: '5381',
    API_ORIGIN: 'http://127.0.0.1:3801',
    BOOTSTRAP_TOKEN: 'e2e-bootstrap-token',
    CALLS_DEV_PORT: '7885',
    CALLS_URL: 'ws://127.0.0.1:7885',
    CALLS_API_KEY: 'devkey',
    CALLS_API_SECRET: 'secret',
    API_READS_PER_MINUTE: '100000',
    BOT_READS_PER_MINUTE: '100000',
  };
}

// The check's windows (CLAUDE.md, "How we check screens"): two at Windows 150 %, and a phone.
export const WINDOWS = [
  { name: '1280x630', width: 1280, height: 630, scale: 1.5 },
  { name: '1279x663', width: 1279, height: 663, scale: 1.5 },
  { name: '390x844', width: 390, height: 844, scale: 1.5, phone: true },
];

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
