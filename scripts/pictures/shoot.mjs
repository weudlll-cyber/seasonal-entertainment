// ============================================================
// File:        shoot.mjs
// Path:        scripts/pictures/shoot.mjs
// Project:     Seasonal Entertainment
// Description: Takes the pictures of the filled state (docs/HOW-TO-CHECK.md): deletes the last
//              run's, fills the demo site (seed.mjs), puts speakers and listeners into the live
//              call, then captures each screen signed out and signed in (the admin pages as the
//              admin, the recovery offer as a new member; panelViews.mjs), in the check's windows,
//              page by page where the main column scrolls; then the views inside a game
//              (embedViews.mjs), the home with only a planned call and, last, the home's Community
//              box with three short and with three long messages. What each page holds
//              that could be a fault (candidates.mjs) is compared with the previous run of the
//              branch (findings.mjs): the run prints NEW / GONE / STAYED and fails on a NEW
//              finding. Named arguments limit the run to screens containing one of them (the data
//              is made afresh either way). As the review pictures (review.mjs, SE_PICTURES_REVIEW=1)
//              the names are whole screen names, one that matches nothing is not taken, and there
//              is no comparison and nothing written to the findings folder.
// ============================================================

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import './env.mjs';
import { MEMBER_PASSWORD } from '../../client/e2e/members.js';
import { findCandidates } from './candidates.mjs';
import * as chat from './chatViews.mjs';
import { embedViews, frameIn } from './embedViews.mjs';
import { ADMIN_STATE } from '../../client/e2e/adminState.js';
import { carryOver, compare, readRun, report, scopeOf, writeRun } from './findings.mjs';
import { panelScreens, reportConversation } from './panelViews.mjs';
import { watchRequests } from './requests.mjs';
import { joinCall } from './stage.mjs';
import { seed } from './seed.mjs';
import { steadyStamps } from './stamps.mjs';
import {
  BROWSER_AFTER,
  DATA,
  FONT_SCALE,
  MEMBERS,
  NOW,
  ORIGIN,
  OUTPUT,
  VIEWER,
  WINDOWS,
} from './settings.mjs';

/* global document, MutationObserver */

// Runs in every page before its scripts (addInitScript): the root font size by a rule on <html>,
// put in as soon as the document has its root.
function largeFont(factor) {
  const put = () => {
    const style = document.createElement('style');
    style.textContent = `html { font-size: ${factor * 100}% !important; }`;
    document.documentElement.append(style);
  };
  if (document.documentElement) put();
  else {
    const watch = new MutationObserver(() => {
      if (!document.documentElement) return;
      watch.disconnect();
      put();
    });
    watch.observe(document, { childList: true });
  }
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
// "+" marks a run of a tree with changes not yet committed.
const dirty = git('status', '--porcelain', '--untracked-files=no') ? '+' : '';
const commit = `${git('rev-parse', '--short', 'HEAD')}${dirty}`;
// The review pictures (review.mjs) are a scratch run: no previous run to compare with.
const review = process.env.SE_PICTURES_REVIEW === '1';
const previous = review ? null : readRun(DATA, branch);

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(OUTPUT, { recursive: true });
const { liveCall } = await seed();
// Scrollbars stay (headless Chromium hides them): a picture shows where an area scrolls.
const browser = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  ignoreDefaultArgs: ['--hide-scrollbars'],
});

// Signs a member in, in the given browser context. The device's key for private messages lives
// in that context only: a saved storage state cannot carry it.
async function logIn(own, name) {
  const page = await own.newPage();
  await page.goto('/login');
  const main = page.getByRole('main');
  await main.getByLabel('Username').fill(name);
  await main.getByLabel('Password').fill(MEMBER_PASSWORD);
  await main.getByRole('button', { name: 'Log in' }).click();
  // The recovery-code offer comes only where the key pair was made: the first login.
  await page.waitForURL((url) => url.pathname !== '/login');
  const skip = page.getByRole('button', { name: 'Skip' });
  await skip.click({ timeout: 8000 }).catch(() => {});
  await page.close();
}

// The session alone (cookie), for the people in the call.
async function signIn(name) {
  const own = await browser.newContext({ baseURL: ORIGIN });
  await logIn(own, name);
  const state = await own.storageState();
  await own.close();
  return state;
}

const post = await chat.posters();
const dm = await chat.privateMessages(browser, logIn);
await reportConversation(browser, logIn);
const stage = await joinCall(browser, liveCall, signIn, MEMBERS);

const SCREENS = [
  { name: 'home', url: '/' },
  {
    name: 'home-chat-open',
    url: '/',
    open: (page) => page.locator('.chat-launcher').click(),
    single: true,
  },
  {
    name: 'home-chat-new',
    url: '/',
    open: async (page) => {
      await page.locator('.chat-launcher').click();
      await chat.newMessages(page, post);
    },
    single: true,
    member: true,
  },
  { name: 'chat', url: '/chat' },
  { name: 'chat-new', url: '/chat', open: (page) => chat.newMessages(page, post) },
  { name: 'direct-list', url: '/chat', open: chat.directList, member: true },
  { name: 'direct-search', url: '/chat', open: chat.memberSearch, member: true },
  { name: 'direct', url: '/chat', open: chat.directConversation, member: true },
  { name: 'direct-new', url: '/chat', open: (page) => chat.directNew(page, dm.send), member: true },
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
  ...panelScreens(liveCall),
];

const run = { when: new Date().toISOString().slice(0, 16), commit, scopes: [], findings: [] };
const problems = [];

// A picture of a page that is still loading proves nothing: wait until every request has been
// answered (requests.mjs) and a call has been joined, then give the last layout a moment.
async function filled(page, answered) {
  await page.waitForLoadState('networkidle');
  await answered();
  // The featured game stands on its first slide: a rotating one gives each run other findings.
  // Paused first, then back to the first: on a slow run it has turned before the pause.
  // Clicked in the page: no waiting for the control to be reachable, which a loaded machine
  // missed, and none where a drawer lies over it.
  await page.evaluate(() => {
    document.querySelector('[aria-label="Pause rotation"]')?.click();
    document.querySelector('.home__game-dot')?.click();
  });
  await page.getByText(/^Joining/).waitFor({ state: 'hidden' });
  await page.waitForTimeout(2500);
  // What the last step asked for in the meantime.
  await answered();
}

// One picture of the window, then one per further page of the scrolling main column (4 at most).
// look() reads the findings of what each picture shows.
async function capture(page, file, look, mask) {
  await look();
  await page.screenshot({ path: `${file}.png`, mask });
  for (let n = 2; n <= 5; n += 1) {
    const moved = await page.evaluate(() => {
      const main = document.querySelector('.shell__main');
      if (!main || main.scrollTop + main.clientHeight >= main.scrollHeight - 2) return false;
      main.scrollTop += main.clientHeight - 40;
      return true;
    });
    if (!moved) return;
    await look();
    await page.screenshot({ path: `${file}-${n}.png`, mask });
  }
}

const only = process.argv.slice(2);
const matches = (name, part) => (review ? name === part : name.includes(part));
const wanted = (name) => only.length === 0 || only.some((part) => matches(name, part));
// The names a picture was taken for.
const asked = new Set();
const { desktop, phone } = embedViews(liveCall);

// One screen's pictures in an open browser context.
async function shoot(own, window, state, screen) {
  const label = `${window.name} ${screen.name} ${state}`;
  // What an earlier screen posted live is on the clock of the job: its minute laid in order again.
  steadyStamps();
  const page = await own.newPage();
  const file = path.join(OUTPUT, window.name, `${screen.name}-${state}`);
  const answered = watchRequests(page);
  try {
    let inner = page;
    let element = null;
    if (screen.src) {
      ({ element, frame: inner } = await frameIn(page, screen));
      if (screen.inside) await screen.inside(inner);
      await page.waitForTimeout(2500);
      await answered();
    } else {
      await page.goto(screen.url);
      await filled(page, answered);
      if (screen.open) {
        await screen.open(page, window);
        await filled(page, answered);
      }
    }
    const where = { window: window.name, screen: screen.name, state };
    const found = [];
    // A guest's name is made at random and a message's minute comes from the job's own clock: on
    // GitHub (a named instant) their boxes are painted over, so a difference is the layout's.
    const mask = NOW
      ? [inner.getByText(/Guest-[a-z0-9]{6}/), inner.getByText(/^\d{2}:\d{2}$/)]
      : [];
    const look = async () => {
      for (const one of await inner.evaluate(findCandidates)) found.push({ ...where, ...one });
    };
    // A layer over the page (drawer, menu) is one picture: the page behind it stays put.
    if (element || screen.single) {
      await look();
      await (element ?? page).screenshot({ path: `${file}.png`, mask });
    } else await capture(page, file, look, mask);
    // Only a screen that was taken counts in the comparison.
    for (const part of only) if (matches(screen.name, part)) asked.add(part);
    run.scopes.push(scopeOf(where));
    run.findings.push(...found);
    // The site remembers an open drawer: the next screen starts with it closed.
    await page.evaluate(() => localStorage.setItem('se.chatDrawer.open', 'false'));
    console.log(`[pictures] ${label}`);
  } catch (err) {
    problems.push(`${label}: ${err.message.split('\n')[0]}`);
    // What the screen showed when the step failed.
    await page.screenshot({ path: `${file}-FAILED.png` }).catch(() => {});
  }
  await page.close();
}

// One browser per window and state, kept across the rounds: a member logs in once.
const contexts = new Map();
async function contextFor(window, state) {
  const key = `${window.name} ${state}`;
  if (!contexts.has(key)) {
    const own = await browser.newContext({
      baseURL: ORIGIN,
      // The same zone and language wherever the run happens (a time and a date read from them).
      timezoneId: 'UTC',
      locale: 'en-GB',
      viewport: { width: window.width, height: window.height },
      deviceScaleFactor: window.scale,
      isMobile: Boolean(window.phone),
      hasTouch: Boolean(window.phone),
      colorScheme: window.theme,
      // The admin's session comes with its state file (no login: its second factor is not ours).
      ...(state === 'admin' && { storageState: ADMIN_STATE }),
    });
    // A large-font setting: the root font size, as the browser's default size would give it.
    if (FONT_SCALE !== 1) await own.addInitScript(largeFont, FONT_SCALE);
    // The named instant of the run (settings.mjs): the page's clock stands still after the data.
    if (NOW) await own.clock.setFixedTime(new Date(NOW + BROWSER_AFTER));
    // Other projects run on this machine: the dev server can take more than the 30 s default.
    own.setDefaultTimeout(90_000);
    if (state === 'member') await logIn(own, VIEWER);
    contexts.set(key, own);
  }
  return contexts.get(key);
}

// The browser a screen is taken in: the admin's, a member made for it (`fresh`), or signed in or
// out (`member` screens need the viewer).
function fitsState(screen, state) {
  if (screen.admin) return state === 'admin';
  if (screen.fresh) return state === 'fresh';
  return !['admin', 'fresh'].includes(state) && !(screen.member && state === 'guest');
}

// Every given screen, per window, signed out, signed in, as the admin and as a new member.
async function round(screensFor) {
  for (const window of WINDOWS) {
    mkdirSync(path.join(OUTPUT, window.name), { recursive: true });
    for (const state of ['guest', 'member', 'admin', 'fresh']) {
      const screens = screensFor(window).filter(
        (screen) =>
          wanted(screen.name) && fitsState(screen, state) && !(screen.phone && !window.phone)
      );
      if (screens.length === 0) continue;
      const own = await contextFor(window, state);
      for (const screen of screens) await shoot(own, window, state, screen);
    }
  }
}

await round((window) => [...SCREENS, ...(window.phone ? phone : desktop)]);

// Only planned calls left: the live one ends. Then the next planned one too, so the card shows
// the call with the longest title.
await stage.endCall(liveCall);
await round(() => [{ name: 'home-planned', url: '/' }]);
await stage.endNext();
await round(() => [{ name: 'home-planned-long', url: '/' }]);

// The Community box at its two ends: three short messages fit, three long ones leave room for one.
for (const as of [3, 4, 5]) await post('Yes.', as);
await round(() => [{ name: 'home-messages-short', url: '/' }]);
const long = 'A long message about the plans for the season that takes all the room it is given.';
for (const as of [0, 1, 2]) await post(long, as);
await round(() => [{ name: 'home-messages-long', url: '/' }]);

await stage.close();
await browser.close();
// A name that matched no screen in the chosen windows and states: nothing was taken for it.
for (const part of only)
  if (!asked.has(part)) problems.push(`${part}: no such screen in these windows`);
for (const problem of problems) console.log(`[pictures] NOT TAKEN ${problem}`);
if (review) {
  console.log(`[pictures] review done: ${OUTPUT}`);
  process.exit(problems.length ? 1 : 0);
}
const result = compare(previous, run);
writeRun(DATA, branch, carryOver(previous, run));
console.log(report(previous, result));
console.log(`[pictures] done: ${OUTPUT}, ${result.new.length} new findings`);
process.exit(problems.length || result.new.length ? 1 : 0);
