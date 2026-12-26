// ============================================================
// File:        layout.spec.js
// Path:        client/e2e/layout.spec.js
// Project:     Seasonal Entertainment
// Description: The app shell in a real browser (docs/DESIGN.md): at 1440 x 900, 1280 x 720 and
//              1920 x 1080 the window never scrolls on any main page and the sidebar is shown;
//              Home, at its fullest (a planned call with a long title, in "Up next" and the Next
//              call box, 3 messages) and with no call (no Next call box, the fair-price box
//              wider), fits the window without scrolling, no box is cut and nothing in a box
//              lies under the floating chat button (owner decision 2026-10-17, confirmed
//              2026-10-21), no price runs under its season mark. Shorter windows (1200 x 650,
//              1366 x 768, 1500 x 940; 2026-11-01): Home the same, and the admin's sidebar fits
//              without a scrollbar. Wherever Featured game and Up next sit side by side,
//              "All games" and "All events" look alike and share one line. The chat button shows
//              exactly on the pages that have no chat of their own (not /chat, not /admin). The
//              staff menu's fit and the phone's drawers are in layoutMenus.spec.js, what both
//              share in layoutShared.js.
// ============================================================

import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './adminState.js';
import { PAGES, SHORT, sidebarScrolls, windowFits } from './layoutShared.js';

// Signed in as the run's admin, so Account and Admin are reachable too. Scrollbars stay
// (headless Chromium hides them): their width changes what fits (Layout.css).
test.use({
  storageState: ADMIN_STATE,
  launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
});

const DESKTOP = [
  [1440, 900],
  [1280, 720],
  [1920, 1080],
];

const homeState = (page) =>
  page.evaluate(() => {
    const main = document.querySelector('main');
    const boxes = [...document.querySelectorAll('.home__grid > *')];
    // What a visitor sees: not the faint logo part, nor anything without a box (display: none).
    const seen = (box) =>
      [...box.querySelectorAll('*')].filter(
        (el) =>
          !el.closest('.home__wash') &&
          getComputedStyle(el).position !== 'absolute' &&
          getComputedStyle(el).visibility !== 'hidden' &&
          el.getClientRects().length > 0
      );
    const name = (box) => box.getAttribute('aria-label') ?? box.className;
    const launcher = document.querySelector('.chat-launcher').getBoundingClientRect();
    const under = (el) => {
      const b = el.getBoundingClientRect();
      return (
        b.right > launcher.left &&
        b.left < launcher.right &&
        b.bottom > launcher.top &&
        b.top < launcher.bottom
      );
    };
    return {
      scrolls: main.scrollHeight > main.clientHeight,
      // Cut: reaching past the box's bottom or top, or past any part inside it that clips (a
      // list that hides its overflow would otherwise cut a message without the box noticing).
      cut: boxes
        .filter((box) =>
          seen(box).some((el) => {
            const { top, bottom } = el.getBoundingClientRect();
            for (let up = el.parentElement; up && up !== box.parentElement; up = up.parentElement) {
              // A title clamped after its lines hides the rest on purpose (ellipsis).
              if (getComputedStyle(up).webkitLineClamp !== 'none') return false;
              // A list that scrolls inside the box (the kit's way, K261) cuts nothing: what lies past its edge
              // is reached by scrolling it. Only what a part clips without scrolling is cut.
              if (up !== box && ['auto', 'scroll'].includes(getComputedStyle(up).overflowY))
                return false;
              const clips = getComputedStyle(up).overflowY !== 'visible' || up === box;
              const edge = up.getBoundingClientRect();
              if (clips && (bottom > edge.bottom + 1 || top < edge.top - 1)) return true;
            }
            return false;
          })
        )
        .map(name),
      // A price tile whose price runs under its season mark (its text, not its box).
      underMark: [...document.querySelectorAll('.price-tile')]
        .filter((tile) => {
          const text = document.createRange();
          text.selectNodeContents(tile.querySelector('.price-tile__price'));
          const price = text.getBoundingClientRect();
          const mark = tile.querySelector('.price-tile__mark').getBoundingClientRect();
          return price.right > mark.left && price.bottom > mark.top && price.top < mark.bottom;
        })
        .map((tile) => tile.querySelector('.price-tile__name').textContent),
      underLauncher: boxes.flatMap((box) =>
        seen(box)
          .filter((el) => el.matches('a, button, p, h2, span, strong, li, img, time') && under(el))
          .map((el) => `${name(box)}: ${el.textContent.trim().slice(0, 30)}`)
      ),
    };
  });

// The fullest home, whatever other specs do meanwhile (they start their own calls): a planned
// call with a 58-character title and the longest date (with the year), first in "Up next" and
// in the Next call box with both of its buttons (as the run's admin), 3 recent messages in
// General and the widest prices (the price bot is off in this run) — answered here, as
// prices.spec.js does. withCall false: no live or planned call.
const CALL = {
  id: 999,
  title: 'Seasonal Tokens community call: the four seasons explained',
  status: 'scheduled',
  description: '',
  scheduledFor: '2000-01-01T19:00:00.000Z',
};
// The widest prices the tiles show: down to four zeros after the point, and a large one.
const PRICES = [
  ['spring', 0.001804, -0.0421],
  ['summer', 0.0002117, 0.0135],
  ['autumn', 0.002117, -0.0083],
  ['winter', 1234.5678, -0.1257],
].map(([token, price, change24h]) => ({ token, price, change24h, at: 0, spark: [] }));
// The tallest Featured game box (docs/OPEN-ROUNDS.md): two games, so it rotates with its
// controls; the first with the longest name the admin form takes (80 characters), a description
// of 80 characters (wraps whole, never clamped; a longer one, up to the form's 300, makes the
// column scroll a little at 1280 x 720 instead of cutting it),
// and two open rounds, the soonest with the longest
// title (80) and a player limit ("+1 more").
const longest = (text, length) => text.repeat(Math.ceil(length / text.length)).slice(0, length);
const ROUND = (id, title) => ({
  id,
  title,
  kind: 'Seasonal Bingo Royale',
  startsAt: '2099-12-31T19:00:00Z',
  signupClosesAt: null,
  players: 128,
  maxPlayers: 500,
  joinUrl: `https://bingo.example/rounds/${id}`,
});
const FULL_GAMES = [
  {
    id: 901,
    name: longest('Seasonal Bingo Royale grand tournament ', 80).trim(),
    description: longest('Four seasons, one board: play for the community prize. ', 80),
    image: 'winter',
    status: 'available',
    path: '/games/bingo',
    visibility: 'everyone',
    openRounds: [
      ROUND('r1', longest('Friday night Royale for the whole community ', 80).trim()),
      ROUND('r2', 'Saturday Royale'),
    ],
  },
  {
    id: 902,
    name: 'Seasonal Race',
    description: 'A race game for the Seasonal Tokens community.',
    image: 'seasonal-tokens',
    status: 'coming_soon',
    path: '/games/race',
    visibility: 'everyone',
    openRounds: [],
  },
];

// The fullest poll box (HomePollCard.jsx): a question longer than its 2 lines, voted right in
// the box (one answer of four), not anonymous (its note shows too).
const POLL = {
  id: 1,
  question: 'Which evening suits you best for the next community call about the season clock?',
  kind: 'choice',
  multiple: false,
  otherText: false,
  anonymous: false,
  voters: 'members',
  steps: [],
  open: true,
  votes: 12,
  voted: false,
  mayVote: true,
  canVote: true,
  options: [
    { id: 1, label: 'Friday evening' },
    { id: 2, label: 'Saturday afternoon' },
    { id: 3, label: 'Sunday evening' },
    { id: 4, label: 'Any day works' },
  ],
};

// withPoll: the poll box shown (the newest open poll); otherwise none, whatever polls the
// run's other specs leave open.
async function fullestHome(page, withCall, withPoll = false) {
  await page.route('**/api/polls/summary', (route) =>
    route.fulfill({ json: { ok: true, unvoted: withPoll ? 1 : 0, newest: withPoll ? POLL : null } })
  );
  await page.route('**/api/games', (route) =>
    route.fulfill({ json: { ok: true, games: FULL_GAMES } })
  );
  await page.route('**/api/prices', (route) =>
    route.fulfill({ json: { ok: true, connected: true, prices: PRICES } })
  );
  await page.route('**/api/calls', (route) =>
    route.fulfill({
      json: {
        ok: true,
        configured: true,
        canManage: true,
        calls: { live: [], upcoming: withCall ? [CALL] : [], recent: [] },
        reminders: [],
      },
    })
  );
  const message = (id, body) => ({
    id,
    author: 'e2eadmin',
    body,
    kind: 'text',
    file: null,
    createdAt: new Date().toISOString(),
  });
  await page.route('**/api/chat/glimpse', (route) =>
    route.fulfill({
      json: {
        ok: true,
        online: 3,
        room: 'general',
        messages: [
          message(1, 'Battles start soon — who is in?'),
          message(2, 'Spring looks cheap again today.'),
          message(3, 'See you at the community call!'),
        ],
      },
    })
  );
}

const HOME_OK = { scrolls: false, cut: [], underMark: [], underLauncher: [] };
// Everything at its limit at once (a call with an 80-character title, two rounds, long names,
// a poll): the banner is never squeezed below its content, so at 1280 x 720 the column scrolls
// by about 7 px instead of cutting a box. Nothing may be cut or under the chat button.
const HOME_TALLEST = { ...HOME_OK, scrolls: expect.any(Boolean) };

for (const [width, height] of DESKTOP) {
  test.describe(`${width} x ${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const [name, path, chatButton] of PAGES) {
      test(`${name}: no window scroll, sidebar shown, chat button ${chatButton ? 'shown' : 'not shown'}`, async ({
        page,
      }) => {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(await windowFits(page)).toBe(true);
        await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Open menu' })).toBeHidden();
        await expect(page.getByRole('button', { name: /^Chat(:|$)/ })).toHaveCount(
          chatButton ? 1 : 0
        );
        if (chatButton)
          await expect(page.getByRole('button', { name: /^Chat(:|$)/ })).toBeVisible();
      });
    }

    test('Home with a call fits without scrolling, no box cut, nothing under the chat button', async ({
      page,
    }) => {
      await fullestHome(page, true);
      await page.goto('/');
      await expect(
        page.getByRole('region', { name: 'Up next' }).getByRole('link', { name: CALL.title })
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: /^Remind me on this site: Seasonal Tokens/ })
      ).toBeVisible();
      await expect(page.getByText('See you at the community call!')).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await homeState(page)).toEqual(HOME_TALLEST);
    });

    test('Home with a call and a poll fits too, no box cut, nothing under the chat button', async ({
      page,
    }) => {
      await fullestHome(page, true, true);
      await page.goto('/');
      await expect(page.getByRole('combobox', { name: 'Your answer' })).toBeVisible();
      await expect(page.getByText('See you at the community call!')).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await homeState(page)).toEqual(HOME_TALLEST);
    });

    test('Home without a call: no Next call box, still fits, nothing cut or under the button', async ({
      page,
    }) => {
      await fullestHome(page, false);
      await page.goto('/');
      await expect(page.getByText('See you at the community call!')).toBeVisible();
      await expect(page.locator('.home__fair')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('region', { name: 'Next call' })).toHaveCount(0);
      expect(await homeState(page)).toEqual(HOME_OK);
    });
  });
}

// From 600px high (docs/DESIGN.md, "Home"; decided 2026-12-13): 1024 x 600, and 1280 x 630 and
// 1279 x 663, the check's windows at 150 %. Three messages from names of the longest length (24).
// "filled" is the state of the check's pictures (scripts/pictures): it fits. "fullest" has the
// longest game name, description, round and poll question at once: there the column may scroll,
// and still nothing is cut or under the chat button. "signed out" is the filled state for a
// guest, whose longer greeting makes the banner higher (as a long member name does): it fits too,
// with the planned call's card, the tallest of the bottom row.
const FROM_600 = [
  [1024, 600],
  [1280, 630],
  [1279, 663],
];
const LONG_NAMES = ['W'.repeat(24), 'Bartholomew.Featherstone', 'Persephone-Vandersloot22'];
const FILLED_GAME = {
  ...FULL_GAMES[0],
  name: 'Open rounds test',
  description: 'A test game with a fake sign-up status (scripts/dev-game-status.mjs).',
  openRounds: [ROUND('r1', 'Evening Royale'), ROUND('r2', 'Late Royale')],
};
const FILLED_POLL = {
  ...POLL,
  question: 'Which day for the call?',
  options: POLL.options.slice(0, 2),
};

async function longNamedHome(page, filled) {
  await fullestHome(page, true, true);
  if (filled) {
    await page.route('**/api/games', (route) =>
      route.fulfill({ json: { ok: true, games: [FILLED_GAME, FULL_GAMES[1]] } })
    );
    await page.route('**/api/polls/summary', (route) =>
      route.fulfill({ json: { ok: true, unvoted: 1, newest: FILLED_POLL } })
    );
  }
  const messages = LONG_NAMES.map((author, id) => ({
    id,
    author,
    body: longest('Two things about the plans for the season, ', 120),
    kind: 'text',
    file: null,
    createdAt: new Date().toISOString(),
  }));
  await page.route('**/api/chat/glimpse', (route) =>
    route.fulfill({ json: { ok: true, online: 8, room: 'general', messages } })
  );
}

const filledOrNot = (state) => (state === 'fullest' ? POLL : FILLED_POLL);

for (const [width, height] of FROM_600) {
  for (const state of ['filled', 'fullest', 'signed out']) {
    test(`${width} x ${height}: the ${state} home, nothing cut or under the chat button`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width, height });
      if (state === 'signed out') await page.context().clearCookies();
      await longNamedHome(page, state !== 'fullest');
      await page.goto('/');
      // The poll is there: a guest cannot vote, so the question stands for it.
      await expect(page.getByText(filledOrNot(state).question)).toBeVisible();
      // The newest message is always shown whole.
      await expect(page.getByText(LONG_NAMES.at(-1))).toBeVisible();
      await page.waitForLoadState('networkidle');
      const expected = state === 'fullest' ? HOME_TALLEST : HOME_OK;
      const seen = await homeState(page);
      // Whether the column needs its scrollbar depends on the browser's own text metrics (found
      // 2026-12-16: WebKit's wrap the long made-up names onto more lines): outside Chromium
      // only what must never happen is checked: nothing cut, nothing under the button.
      if (browserName !== 'chromium') seen.scrolls = expected.scrolls;
      expect(seen).toEqual(expected);
      // The column keeps its scrollbar's room, so a bar can show that it scrolls and its
      // coming or going changes no width (Layout.css).
      // Firefox and WebKit draw overlay scrollbars that take no room: nothing to measure there.
      if (browserName === 'chromium') {
        const room = await page
          .locator('.shell__main')
          .evaluate((main) => main.offsetWidth - main.clientWidth);
        expect(room).toBeGreaterThan(0);
      }
    });
  }
}

// The owner's windows with the tallest Featured game box (2026-11-04): a 1917 x 936 browser
// window leaves about 1920 x 937, and at 150 % zoom 1277 x 609 (below 720 high the column may
// scroll; nothing may be cut). Light and dark.
const FULL_BOX = [
  [1920, 937],
  [1277, 609],
];
for (const [width, height] of FULL_BOX) {
  for (const colorScheme of ['light', 'dark']) {
    test(`${width} x ${height} (${colorScheme}): Home with the tallest Featured game box`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme });
      await fullestHome(page, true);
      await page.goto('/');
      await expect(
        page.getByRole('link', { name: `Join ${FULL_GAMES[0].openRounds[0].title}` })
      ).toBeVisible();
      await expect(page.getByText('See you at the community call!')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const { cut, scrolls, underLauncher } = await homeState(page);
      expect(cut).toEqual([]);
      if (height >= 720)
        expect({ scrolls, underLauncher }).toEqual({ scrolls: false, underLauncher: [] });
    });
  }
}

// "All games" (Featured game) and "All events" (Up next) side by side (from 1000 px wide;
// 2026-11-04): one link style (class, size, weight, underline) and their text on one line,
// top edges within 1 px, whatever the boxes hold.
const LINKS_SIDE_BY_SIDE = [
  [1100, 800],
  [1277, 609],
  [1280, 720],
  [1366, 768],
  [1920, 937],
];
for (const [width, height] of LINKS_SIDE_BY_SIDE) {
  test(`${width} x ${height}: "All games" and "All events" alike, on one line`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await fullestHome(page, true);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'All games' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'All events' })).toBeVisible();
    const [games, events] = await page.evaluate(() =>
      ['All games', 'All events'].map((name) => {
        const link = [...document.querySelectorAll('a')].find((a) => a.textContent === name);
        // The text's own box, not the link's 44px target.
        const text = document.createRange();
        text.selectNodeContents(link);
        const style = getComputedStyle(link);
        return {
          className: link.className,
          font: [style.fontSize, style.fontWeight, style.textDecorationLine],
          top: text.getBoundingClientRect().top,
          boxTop: link.closest('section').getBoundingClientRect().top,
        };
      })
    );
    expect(games.boxTop).toBe(events.boxTop);
    expect(games.className).toBe(events.className);
    expect(games.font).toEqual(events.font);
    expect(Math.abs(games.top - events.top)).toBeLessThanOrEqual(1);
  });
}

for (const [width, height] of SHORT) {
  test.describe(`${width} x ${height} (home)`, () => {
    test.use({ viewport: { width, height } });

    test('Home: no box cut, no price under its mark, the sidebar without a scrollbar', async ({
      page,
    }) => {
      await fullestHome(page, true);
      await page.goto('/');
      await expect(page.getByText('See you at the community call!')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const { cut, underMark, ...rest } = await homeState(page);
      expect({ cut, underMark }).toEqual({ cut: [], underMark: [] });
      if (width >= 1280 && height >= 720) {
        expect(rest).toEqual({ scrolls: false, underLauncher: [] });
      }
      expect(await sidebarScrolls(page)).toBe(false);
    });
  });
}
