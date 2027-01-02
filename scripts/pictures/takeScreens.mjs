// ============================================================
// File:        takeScreens.mjs
// Path:        scripts/pictures/takeScreens.mjs
// Project:     Seasonal Entertainment
// Description: Turns the site's screens (shoot.mjs) into the kit's capture screens: one screen per
//              page of the scrolling main column (`-p2`, `-p3`, ... up to five, as many as the
//              column has in this window), named with the browser's state and the text size
//              (`home-member-p2-t1.3`), so a name is the same on both sides of a comparison and
//              in both colour schemes. A screen opens itself: the page's clock at the run's named
//              instant, the address, every request answered, the screen's own steps, the page's
//              scroll; what a run makes up on its own (a guest's name, a message's minute) is
//              marked `data-sk-volatile` (the kit paints it over); the layout findings
//              (candidates.mjs) are read on the first page of each look.
// ============================================================

import { findCandidates } from './candidates.mjs';
import { frameIn } from './embedViews.mjs';
import { scopeOf } from './findings.mjs';
import { BROWSER_AFTER, NOW } from './settings.mjs';
import { steadyStamps } from './stamps.mjs';

/* global document, matchMedia */

// At most this many pages of the main column are taken for one screen.
const PAGES = 5;

// A page that is still loading proves nothing: every request answered, a call joined, then the
// last layout a moment (2500 ms: the kit waits for stillness after it).
async function filled(page, answered) {
  await page.waitForLoadState('networkidle');
  await answered();
  // The featured game stands on its first slide: a rotating one gives each run other pictures.
  // Clicked in the page: no waiting for a control to be reachable, none where a drawer lies over it.
  await page.evaluate(() => {
    document.querySelector('[aria-label="Pause rotation"]')?.click();
    document.querySelector('.home__game-dot')?.click();
  });
  await page.getByText(/^Joining/).waitFor({ state: 'hidden' });
  await page.waitForTimeout(2500);
  await answered();
}

// The screen's own page, up to its picture; returns the part the screen's steps ran in.
async function reach(page, screen, window, answered) {
  // A new member's screen starts signed out, with nothing kept.
  if (screen.fresh) {
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear()).catch(() => {});
  }
  if (screen.src) {
    const { frame } = await frameIn(page, screen);
    if (screen.inside) await screen.inside(frame);
    await page.waitForTimeout(2500);
    await answered();
    return frame;
  }
  await page.goto(screen.url);
  await filled(page, answered);
  if (screen.open) {
    const theme = await page.evaluate(() =>
      matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    );
    await screen.open(page, { ...window, theme });
    await filled(page, answered);
  }
  return page;
}

// The column's steps down to page `n` (one window less 40 px each, as a person scrolls).
async function scrollTo(page, n) {
  await page.evaluate((steps) => {
    const main = document.querySelector('.shell__main');
    for (let i = 1; main && i < steps; i += 1) main.scrollTop += main.clientHeight - 40;
  }, n);
}

// How many pages the main column has where the screen stands. A layer or a frame is one picture,
// and is not opened here: a new member's first login happens once.
async function pagesOf(page, screen, window, answered) {
  if (screen.single || screen.src) return 1;
  await reach(page, screen, window, answered);
  return page.evaluate((limit) => {
    const main = document.querySelector('.shell__main');
    if (!main) return 1;
    let n = 1;
    let top = 0;
    while (top + main.clientHeight < main.scrollHeight - 2 && n < limit) {
      top += main.clientHeight - 40;
      n += 1;
    }
    return n;
  }, PAGES);
}

// What a run makes up on its own is painted over by the kit: a guest's name is made at random and a
// message's minute comes from the job's own clock (only where the run has a named instant).
async function markVolatile(inner) {
  if (!NOW) return;
  await inner.evaluate(() => {
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length > 0) continue;
      const text = el.textContent.trim();
      if (/Guest-[a-z0-9]{6}/.test(text) || /^\d{2}:\d{2}$/.test(text)) {
        el.setAttribute('data-sk-volatile', '');
      }
    }
  });
}

// The kit's screens of one state in one window. `found` collects the layout findings, `scopes` the
// (window, screen, state) looks that were taken; the first page of each look reads them.
export async function takeScreens({ page, screens, window, state, font, answered, run }) {
  const out = [];
  for (const screen of screens) {
    // The pre-count runs the screen's steps once; the look itself runs them again.
    const count = await pagesOf(page, screen, window, answered);
    for (let n = 1; n <= count; n += 1) {
      const name = `${screen.name}-${state}${n > 1 ? `-p${n}` : ''}-t${font}`;
      out.push({
        name,
        open: async (shot) => {
          steadyStamps();
          // The kit has put the page's clock at its own instant: back to the run's.
          await shot.clock.setFixedTime(NOW ? new Date(NOW + BROWSER_AFTER) : new Date());
          const inner = await reach(shot, screen, window, answered);
          if (n > 1) await scrollTo(shot, n);
          await markVolatile(inner);
          if (n === 1) await look(inner, shot, { window, screen, state }, run);
          // The site remembers an open drawer: the next screen starts with it closed.
          await shot.evaluate(() => localStorage.setItem('se.chatDrawer.open', 'false'));
        },
      });
    }
  }
  return out;
}

// The findings of one look (candidates.mjs) and the look's scope (findings.mjs).
async function look(inner, page, where, run) {
  const theme = await page.evaluate(() =>
    matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  );
  const at = {
    window: `${where.window.name}-${theme}`,
    screen: where.screen.name,
    state: where.state,
  };
  for (const one of await inner.evaluate(findCandidates)) run.findings.push({ ...at, ...one });
  run.scopes.push(scopeOf(at));
}
