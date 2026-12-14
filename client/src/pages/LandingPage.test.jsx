// ============================================================
// File:        LandingPage.test.jsx
// Path:        client/src/pages/LandingPage.test.jsx
// Project:     Seasonal Entertainment
// Description: Guards the home page: the greeting (with the username when signed in; for
//              guests only, "New here? Start here" beside it), the
//              featured game from the games data (a "Coming soon" badge only when the data says
//              so), the event bot's next two occurrences that still take place (or "not
//              connected"), merged in time order with the site's live and planned calls (the
//              Calls page's answer, never an ended call; each linking to its page, a live one
//              "Live now"), the Next call box only with a live or planned call, the four season
//              tiles in calendar order with their marks (each price carrying its length, which
//              sizes it beside the mark), only whole entries in "Up next" (one that would be cut
//              is hidden and inert), and the Community box leading to the chat. Prices
//              themselves: prices.test.jsx.
// ============================================================

import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionProvider, SIGNED_IN_KEY } from '../session/SessionContext.jsx';
import { GUEST, mockApi, signedIn } from '../test/mockApi.js';
import LandingPage from './LandingPage.jsx';
import { wholeCountFromEnd, wholeItemCount } from '../components/useWholeItems.js';

const game = (overrides) => ({
  id: 1,
  name: 'Seasonal Race',
  description: 'Race the seasons.',
  image: 'seasonal-tokens',
  status: 'coming_soon',
  path: '/games/race',
  ...overrides,
});
// Wednesday 21 October 12:34 UTC; the home page asks from the full hour, for seven days.
const NOW = Date.parse('2026-10-21T12:34:00Z');
const FROM = Date.parse('2026-10-21T12:00:00Z');
const UP_NEXT = `GET /bot-events?from=${FROM}&to=${FROM + 7 * 24 * 60 * 60_000}`;
const occurrence = (id, start, status = 'scheduled') => ({
  id,
  ids: [id, id * 10], // the bot's copies of this date, one per channel
  name: `Event ${id}`,
  start: Date.parse(start),
  status,
});
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

function home({
  session = GUEST,
  games = [game()],
  bot = { connected: true, occurrences: [] },
  calls = { configured: false },
} = {}) {
  const sent = mockApi({
    ...session,
    'GET /games': { body: { ok: true, games } },
    [UP_NEXT]: { body: { ok: true, ...bot } },
    'GET /calls': { body: { ok: true, reminders: [], ...calls } },
  });
  render(
    <MemoryRouter>
      <SessionProvider>
        <LandingPage timeZone="UTC" />
      </SessionProvider>
    </MemoryRouter>
  );
  return sent;
}
// A GET /api/calls answer with calls set up; call(): one call of its lists.
const configured = (lists) => ({
  configured: true,
  calls: { live: [], upcoming: [], recent: [], ...lists },
});
const call = (id, title, status, times = {}) => ({
  id,
  title,
  status,
  scheduledFor: null,
  ...times,
});
const upNextItems = async () =>
  (await within(screen.getByRole('region', { name: 'Up next' })).findAllByRole('listitem')).map(
    (i) => i.textContent.replace(/\s/g, ' ')
  );

describe('home', () => {
  it('greets guests generally and members by name', async () => {
    home();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Welcome to Seasonal Entertainment'
    );
    home({ session: signedIn({ id: 2, username: 'mia', role: 'member' }) });
    expect(await screen.findByRole('heading', { name: 'Welcome back, mia' })).toBeInTheDocument();
  });

  it('guests get "New here? Start here" beside the greeting', async () => {
    home();
    expect(await screen.findByRole('link', { name: 'New here? Start here' })).toHaveAttribute(
      'href',
      '/start'
    );
  });

  it('members do not', async () => {
    home({ session: signedIn({ id: 2, username: 'mia', role: 'member' }) });
    await screen.findByRole('heading', { name: 'Welcome back, mia' });
    expect(screen.queryByRole('link', { name: 'New here? Start here' })).toBeNull();
  });

  // jsdom: a hidden link still has its text, so the line's absence is read from the text.
  const startLine = () => screen.queryByText('New here? Start here');

  it('a browser last signed in has no such line from the first paint', () => {
    localStorage.setItem(SIGNED_IN_KEY, '1');
    home({ session: signedIn({ id: 2, username: 'mia', role: 'member' }) });
    expect(startLine()).toBeNull();
  });

  it('any other browser keeps the line its place, and a guest sees it', async () => {
    home();
    expect(startLine()).not.toBeNull();
    expect(startLine()).not.toBeVisible();
    await screen.findByRole('link', { name: 'New here? Start here' });
  });

  it('a sign-in that has ended brings the line back and is forgotten', async () => {
    localStorage.setItem(SIGNED_IN_KEY, '1');
    home();
    await screen.findByRole('link', { name: 'New here? Start here' });
    expect(localStorage.getItem(SIGNED_IN_KEY)).toBeNull();
  });

  it('features the first game; the badge only when it is coming soon', async () => {
    home({ games: [game(), game({ id: 2, name: 'Other' })] });
    const card = screen.getByRole('region', { name: 'Featured game' });
    expect(await within(card).findByRole('heading', { name: 'Seasonal Race' })).toBeInTheDocument();
    expect(within(card).getByText('Coming soon')).toBeInTheDocument();
    expect(within(card).queryByText('Other')).toBeNull();
  });

  it('an available game gets a Play link and no badge', async () => {
    home({ games: [game({ status: 'available' })] });
    const card = screen.getByRole('region', { name: 'Featured game' });
    expect(await within(card).findByRole('link', { name: 'Play Seasonal Race' })).toHaveAttribute(
      'href',
      '/games/race/'
    );
    expect(within(card).queryByText('Coming soon')).toBeNull();
  });

  it("shows the bot's next two occurrences that still take place, soonest first", async () => {
    const occurrences = [
      occurrence(1, '2026-10-21T12:00:00Z'), // started before now
      occurrence(2, '2026-10-21T18:00:00Z', 'canceled'),
      { ...occurrence(3, '2026-10-22T09:00:00Z'), image: '/media/bot-images/a.webp?v=1' },
      occurrence(4, '2026-10-23T09:00:00Z'),
      occurrence(5, '2026-10-24T09:00:00Z'),
    ];
    home({ bot: { connected: true, occurrences } });
    const card = screen.getByRole('region', { name: 'Up next' });
    const items = await within(card).findAllByRole('listitem');
    expect(items.map((i) => i.textContent.replace(/\s/g, ' '))).toEqual([
      'Event 3Thursday 22 October, 09:00 UTC',
      'Event 4Friday 23 October, 09:00 UTC',
    ]);
    // The event's image, small, with its name as alt text; none where the server has none.
    expect(within(items[0]).getByRole('img', { name: 'Event 3' })).toHaveAttribute(
      'src',
      '/media/bot-images/a.webp?v=1'
    );
    expect(within(items[1]).queryByRole('img')).toBeNull();
    expect(within(card).getByRole('link', { name: 'All events' })).toHaveAttribute(
      'href',
      '/events'
    );
  });

  it('says so when nothing is planned in the next seven days', async () => {
    home();
    expect(await screen.findByText('No events in the next seven days.')).toBeInTheDocument();
  });

  it('without the event bot: says the calendar is not connected', async () => {
    home({ bot: { connected: false, occurrences: [] } });
    expect(await screen.findByText('The event calendar is not connected.')).toBeInTheDocument();
  });

  it('shows the four season tiles in calendar order, each with its mark', () => {
    home();
    const card = screen.getByRole('region', { name: 'Seasonal Tokens' });
    const tiles = within(card).getAllByRole('listitem');
    expect(tiles.map((tile) => tile.className)).toEqual(
      ['spring', 'summer', 'autumn', 'winter'].map((id) => `price-tile price-tile--${id}`)
    );
    expect(tiles.map((tile) => tile.querySelector('.price-tile__mark img').src)).toEqual(
      ['spring', 'summer', 'autumn', 'winter'].map((id) => expect.stringContaining(id))
    );
  });

  it('the Community box leads to the chat', () => {
    home();
    const card = screen.getByRole('region', { name: 'Community' });
    expect(within(card).getByRole('link', { name: 'Open the chat' })).toHaveAttribute(
      'href',
      '/chat'
    );
  });

  it("each tile's price carries its length, which sizes it beside the mark", async () => {
    mockApi({
      ...GUEST,
      'GET /games': { body: { ok: true, games: [] } },
      [UP_NEXT]: { body: { ok: true, connected: true, occurrences: [] } },
      'GET /calls': { body: { ok: true, reminders: [], configured: false } },
      'GET /prices': {
        body: { ok: true, connected: true, prices: [{ token: 'summer', price: 0.0002117 }] },
      },
    });
    render(
      <MemoryRouter>
        <SessionProvider>
          <LandingPage timeZone="UTC" />
        </SessionProvider>
      </MemoryRouter>
    );
    const price = await screen.findByText('$0.0002117');
    expect(price.style.getPropertyValue('--chars')).toBe('10');
  });
});

describe('home: only whole entries in Up next', () => {
  // The layout jsdom lacks: the list ends at 100px, the entries at 80px and 140px.
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function box() {
      if (this.classList.contains('home__events')) return { bottom: 100 };
      const index = [...(this.parentElement?.children ?? [])].indexOf(this);
      return { bottom: this.tagName === 'LI' ? [80, 140][index] : 0 };
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('an entry that would be cut is hidden and out of reach; the whole one stays', async () => {
    home({
      bot: {
        connected: true,
        occurrences: [occurrence(3, '2026-10-22T09:00:00Z'), occurrence(4, '2026-10-23T09:00:00Z')],
      },
    });
    const items = await within(screen.getByRole('region', { name: 'Up next' })).findAllByRole(
      'listitem',
      { hidden: true }
    );
    await vi.waitFor(() => expect(items[1]).toHaveClass('home__item--cut'));
    expect(items[1]).toHaveAttribute('inert');
    expect(items[0]).not.toHaveClass('home__item--cut');
    expect(items[0]).not.toHaveAttribute('inert');
  });
});

describe('wholeItemCount', () => {
  it('counts the leading items that end inside the list', () => {
    expect(wholeItemCount(100, [40, 80, 120])).toBe(2);
    expect(wholeItemCount(100, [40, 100.4])).toBe(2); // rounding, not a cut
    expect(wholeItemCount(100, [120, 60])).toBe(0); // the first does not fit: none shown
    expect(wholeItemCount(100, [])).toBe(0);
  });

  it('from the end: the trailing items whose heights and gaps fit', () => {
    expect(wholeCountFromEnd(100, [40, 40, 40], 4)).toBe(2);
    expect(wholeCountFromEnd(100, [10, 48, 48], 4)).toBe(2); // the gap to a third one counts too
    expect(wholeCountFromEnd(88, [40, 40, 40], 8)).toBe(2); // exactly full
    expect(wholeCountFromEnd(100, [20, 120], 4)).toBe(0); // the newest does not fit: none shown
    expect(wholeCountFromEnd(100, [], 4)).toBe(0);
  });
});

describe('home: site calls', () => {
  it("Up next merges the site's planned call with the bot's events in time order", async () => {
    const planned = call(7, 'Town hall', 'scheduled', { scheduledFor: '2026-10-22T18:30:00Z' });
    home({
      bot: {
        connected: true,
        occurrences: [occurrence(3, '2026-10-22T09:00:00Z'), occurrence(4, '2026-10-23T09:00:00Z')],
      },
      calls: configured({ upcoming: [planned] }),
    });
    expect(await upNextItems()).toEqual([
      'Event 3Thursday 22 October, 09:00 UTC',
      'Town hallThursday 22 October, 18:30 UTC',
    ]);
    const card = screen.getByRole('region', { name: 'Up next' });
    const link = within(card).getByRole('link', { name: 'Town hall' });
    expect(link).toHaveAttribute('href', '/calls/7');
    expect(link).toHaveAttribute('title', 'Town hall'); // the whole title, however it is cut
    // The calls quarter is the call's picture.
    const picture = within(card).getAllByRole('listitem')[1].querySelector('img');
    expect(picture).toHaveAttribute('src', '/brand/quarter-calls.webp');
  });

  it("a guest sees just the live and planned calls of the Calls page's answer", async () => {
    const sent = home({
      bot: { connected: true, occurrences: [occurrence(3, '2026-10-24T09:00:00Z')] },
      calls: configured({
        live: [call(1, 'On air', 'live', { startedAt: '2026-10-21T12:00:00Z' })],
        upcoming: [call(2, 'No time yet', 'scheduled')],
        recent: [call(3, 'Ended call', 'ended', { endedAt: '2026-10-21T11:00:00Z' })],
      }),
    });
    expect(await upNextItems()).toEqual([
      'On airLive now',
      'Event 3Saturday 24 October, 09:00 UTC',
    ]);
    // From the Calls page's own request, as a guest: no second way to the calls.
    expect(sent.map((c) => c.key).filter((k) => k.includes('calls'))).toEqual(['GET /calls']);
    expect(screen.queryByText('Ended call')).toBeNull();
  });

  it("calls not set up: Up next shows the bot's events only, and no Next call box", async () => {
    home({ bot: { connected: true, occurrences: [occurrence(3, '2026-10-22T09:00:00Z')] } });
    expect(await upNextItems()).toEqual(['Event 3Thursday 22 October, 09:00 UTC']);
    expect(screen.queryByRole('region', { name: 'Next call' })).toBeNull();
  });

  it('the Next call box only with a live or planned call', async () => {
    home({ calls: configured({ recent: [call(3, 'Ended call', 'ended')] }) });
    await screen.findByText('No events in the next seven days.');
    expect(screen.queryByRole('region', { name: 'Next call' })).toBeNull();
    home({ calls: configured({ upcoming: [call(2, 'Q&A', 'scheduled')] }) });
    expect(await screen.findByRole('region', { name: 'Next call' })).toHaveTextContent('Q&A');
  });
});

describe('home: calls linked to bot events', () => {
  const linked = (id, status, occurrenceStart, times) =>
    call(id, 'Town hall', status, {
      botOccurrenceId: 3,
      botOccurrenceStart: Date.parse(occurrenceStart),
      ...times,
    });

  it('the linked event offers "Listen on this site"; the call is not listed twice', async () => {
    home({
      bot: { connected: true, occurrences: [occurrence(3, '2026-10-22T09:00:00Z')] },
      calls: configured({
        upcoming: [
          linked(7, 'scheduled', '2026-10-22T09:00:00Z', { scheduledFor: '2026-10-22T09:00:00Z' }),
        ],
      }),
    });
    expect(await upNextItems()).toEqual([
      'Event 3Thursday 22 October, 09:00 UTC · Listen on this site',
    ]);
    expect(screen.getByRole('link', { name: 'Listen on this site' })).toHaveAttribute(
      'href',
      '/calls/7'
    );
  });

  it("a call linked to another channel's copy of the date still rides on it", async () => {
    home({
      bot: { connected: true, occurrences: [occurrence(3, '2026-10-22T09:00:00Z')] },
      calls: configured({
        upcoming: [
          {
            ...linked(7, 'scheduled', '2026-10-22T09:00:00Z', {
              scheduledFor: '2026-10-22T09:00:00Z',
            }),
            botOccurrenceId: 30, // saved before the site grouped the copies
          },
        ],
      }),
    });
    expect(await upNextItems()).toEqual([
      'Event 3Thursday 22 October, 09:00 UTC · Listen on this site',
    ]);
  });

  it('while the linked call is live, the event says "Live now"', async () => {
    home({
      bot: { connected: true, occurrences: [occurrence(3, '2026-10-22T09:00:00Z')] },
      calls: configured({
        live: [linked(7, 'live', '2026-10-22T09:00:00Z', { startedAt: '2026-10-21T12:30:00Z' })],
      }),
    });
    expect(await upNextItems()).toEqual(['Event 3Live now · Listen on this site']);
  });

  it('an event that moved loses its call: the call is listed as itself', async () => {
    home({
      bot: { connected: true, occurrences: [occurrence(3, '2026-10-22T11:00:00Z')] },
      calls: configured({
        upcoming: [
          linked(7, 'scheduled', '2026-10-22T09:00:00Z', { scheduledFor: '2026-10-22T09:00:00Z' }),
        ],
      }),
    });
    expect(await upNextItems()).toEqual([
      'Town hallThursday 22 October, 09:00 UTC',
      'Event 3Thursday 22 October, 11:00 UTC',
    ]);
    expect(screen.queryByRole('link', { name: 'Listen on this site' })).toBeNull();
  });

  it('a guest sees "Listen on this site" only for calls the Calls page shows them', async () => {
    // An ended call is in the guest's answer only under "recent", never as live or planned.
    home({
      bot: { connected: true, occurrences: [occurrence(3, '2026-10-22T09:00:00Z')] },
      calls: configured({ recent: [linked(7, 'ended', '2026-10-22T09:00:00Z')] }),
    });
    expect(await upNextItems()).toEqual(['Event 3Thursday 22 October, 09:00 UTC']);
  });
});
