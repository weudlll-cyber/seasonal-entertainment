// ============================================================
// File:        reloads.mjs
// Path:        scripts/pictures/reloads.mjs
// Project:     Seasonal Entertainment
// Description: Counts how often each page reloads the chat's account state (GET /api/chat/unread,
//              /api/chat/favourites and every other GET under /api) while messages arrive: six
//              members each keep one page open (home, chat, events, polls, prices, account), two
//              others post a message every 2.5 to 4 s (every 4th into another room, every 20th
//              with an @mention). Run against the picture demo (demo.mjs; the ports of
//              settings.mjs). Args: out-file, minutes (default 10). Direct messages are left out
//              (end-to-end encrypted: the script has no keys).
// ============================================================

import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { signedInApi, send } from './api.mjs';
import './env.mjs';
import { MEMBERS, ORIGIN } from './settings.mjs';

const outFile = process.argv[2];
const minutes = Number(process.argv[3] ?? 10);
const PAGES = [
  ['home', '/'],
  ['chat', '/chat'],
  ['events', '/events'],
  ['polls', '/polls'],
  ['prices', '/prices'],
  ['account', '/account'],
];
const readers = MEMBERS.slice(0, PAGES.length);
const writers = MEMBERS.slice(6);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const stats = {};
const start = { t: 0 };
for (const [i, [name, url]] of PAGES.entries()) {
  const api = await signedInApi(readers[i]);
  const ctx = await browser.newContext({
    storageState: await api.storageState(),
    viewport: { width: 1280, height: 800 },
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  stats[name] = {};
  page.on('request', (req) => {
    if (!start.t || req.method() !== 'GET') return;
    const u = new URL(req.url());
    if (!u.pathname.startsWith('/api/')) return;
    const key = u.pathname.replace(/\/\d+/g, '/:id');
    stats[name][key] = (stats[name][key] ?? 0) + 1;
  });
  await page.goto(ORIGIN + url, { waitUntil: 'networkidle' });
}
await sleep(3000);

const writerApis = [];
for (const w of writers) writerApis.push(await signedInApi(w));
const rooms = (await (await writerApis[0].get('/api/chat/rooms')).json()).rooms.map((r) => r.slug);
let sent = 0;
let mentions = 0;
start.t = Date.now();
const end = start.t + minutes * 60_000;
for (let n = 0; Date.now() < end; n += 1) {
  const api = writerApis[n % writerApis.length];
  const slug = n % 4 === 3 && rooms.length > 1 ? rooms[1 + (n % (rooms.length - 1))] : 'general';
  const mention = n % 20 === 7 ? `@${readers[n % readers.length]} ` : '';
  try {
    await send(api, 'post', `/api/chat/rooms/${slug}/messages`, { body: `${mention}load ${n}` });
    sent += 1;
    if (mention) mentions += 1;
  } catch (e) {
    console.log('send failed', String(e.message).slice(0, 80));
  }
  await sleep(2500 + Math.random() * 1500);
}
await sleep(2000);
const result = { minutes, sent, mentions, rooms: rooms.length, pages: {} };
for (const [name] of PAGES) {
  const count = (re) =>
    Object.entries(stats[name])
      .filter(([k]) => re.test(k))
      .reduce((a, [, v]) => a + v, 0);
  result.pages[name] = {
    unread: count(/\/chat\/unread$/),
    favourites: count(/\/chat\/favourites$/),
    unreadPerMin: +(count(/\/chat\/unread$/) / minutes).toFixed(2),
    favouritesPerMin: +(count(/\/chat\/favourites$/) / minutes).toFixed(2),
    allGets: stats[name],
  };
}
fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await browser.close();
