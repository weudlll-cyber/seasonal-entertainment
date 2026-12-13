// ============================================================
// File:        shoot.mjs
// Path:        scripts/pictures/shoot.mjs
// Project:     Seasonal Entertainment
// Description: Takes the pictures of the filled state (docs/HOW-TO-CHECK.md): deletes the last
//              run's, fills the demo site (seed.mjs), puts speakers and listeners into the live
//              call, then captures each screen signed out and signed in, in the check's windows,
//              page by page where the main column scrolls. Beside the pictures, candidates.json
//              names text that is cut and boxes that scroll: hints for the eye, never a verdict.
// ============================================================

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { findCandidates } from './candidates.mjs';
import { joinCall } from './stage.mjs';
import { seed } from './seed.mjs';
import { MEMBERS, ORIGIN, OUTPUT, VIEWER, WINDOWS } from './settings.mjs';

/* global document */

const { MEMBER_PASSWORD } = await import('../../client/e2e/members.js');

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(OUTPUT, { recursive: true });
const { liveCall } = await seed();
// Scrollbars stay (headless Chromium hides them): a picture shows where an area scrolls.
const browser = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  ignoreDefaultArgs: ['--hide-scrollbars'],
});

// The viewer signs in once; the saved state keeps the cookie and this device's message key.
async function signIn(name) {
  const own = await browser.newContext({ baseURL: ORIGIN });
  const page = await own.newPage();
  await page.goto('/login');
  const main = page.getByRole('main');
  await main.getByLabel('Username').fill(name);
  await main.getByLabel('Password').fill(MEMBER_PASSWORD);
  await main.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  const state = await own.storageState({ indexedDB: true });
  await own.close();
  return state;
}

const viewerState = await signIn(VIEWER);
const stage = await joinCall(browser, liveCall, signIn, MEMBERS);

const SCREENS = [
  { name: 'home', url: '/' },
  {
    name: 'home-chat-open',
    url: '/',
    open: (page) => page.locator('.chat-launcher').click(),
    single: true,
  },
  { name: 'chat', url: '/chat' },
  { name: 'polls', url: '/polls' },
  { name: 'events', url: '/events' },
  { name: 'calls', url: '/calls' },
  {
    name: 'call-live',
    url: `/calls/${liveCall}`,
    open: (page) => page.getByRole('button', { name: 'Join call' }).click(),
  },
  { name: 'start', url: '/start' },
  { name: 'games', url: '/games' },
  { name: 'prices', url: '/info/prices' },
  { name: 'account', url: '/account', member: true },
  { name: 'profile', url: `/members/${VIEWER}`, member: true },
  {
    name: 'menu',
    url: '/',
    phone: true,
    open: (page) => page.getByRole('button', { name: 'Open menu' }).click(),
    single: true,
  },
];

const candidates = [];
const problems = [];

// A picture of a page that is still loading proves nothing: wait until the requests have stopped
// and a call has been joined, then give the last layout a moment.
async function filled(page) {
  await page.waitForLoadState('networkidle');
  await page.getByText(/^Joining/).waitFor({ state: 'hidden' });
  await page.waitForTimeout(2500);
}

// One picture of the window, then one per further page of the scrolling main column (4 at most).
async function capture(page, file) {
  await page.screenshot({ path: `${file}.png` });
  for (let n = 2; n <= 5; n += 1) {
    const moved = await page.evaluate(() => {
      const main = document.querySelector('.shell__main');
      if (!main || main.scrollTop + main.clientHeight >= main.scrollHeight - 2) return false;
      main.scrollTop += main.clientHeight - 40;
      return true;
    });
    if (!moved) return;
    await page.screenshot({ path: `${file}-${n}.png` });
  }
}

for (const window of WINDOWS) {
  const folder = path.join(OUTPUT, window.name);
  mkdirSync(folder, { recursive: true });
  for (const state of ['guest', 'member']) {
    const own = await browser.newContext({
      baseURL: ORIGIN,
      viewport: { width: window.width, height: window.height },
      deviceScaleFactor: window.scale,
      isMobile: Boolean(window.phone),
      hasTouch: Boolean(window.phone),
      ...(state === 'member' ? { storageState: viewerState } : {}),
    });
    for (const screen of SCREENS) {
      if ((screen.member && state === 'guest') || (screen.phone && !window.phone)) continue;
      const label = `${window.name} ${screen.name} ${state}`;
      const page = await own.newPage();
      try {
        await page.goto(screen.url);
        await filled(page);
        if (screen.open) {
          await screen.open(page);
          await filled(page);
        }
        for (const found of await page.evaluate(findCandidates)) {
          candidates.push({ window: window.name, screen: screen.name, state, ...found });
        }
        const file = path.join(folder, `${screen.name}-${state}`);
        // A layer over the page (drawer, menu) is one picture: the page behind it stays put.
        if (screen.single) await page.screenshot({ path: `${file}.png` });
        else await capture(page, file);
        // The site remembers an open drawer: the next screen starts with it closed.
        await page.evaluate(() => localStorage.setItem('se.chatDrawer.open', 'false'));
        console.log(`[pictures] ${label}`);
      } catch (err) {
        problems.push(`${label}: ${err.message.split('\n')[0]}`);
      }
      await page.close();
    }
    await own.close();
  }
}

writeFileSync(path.join(OUTPUT, 'candidates.json'), JSON.stringify(candidates, null, 2));
await stage.close();
await browser.close();
console.log(`[pictures] done: ${OUTPUT}, ${candidates.length} candidates`);
for (const problem of problems) console.log(`[pictures] NOT TAKEN ${problem}`);
process.exit(problems.length ? 1 : 0);
