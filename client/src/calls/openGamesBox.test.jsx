// ============================================================
// File:        openGamesBox.test.jsx
// Path:        client/src/calls/openGamesBox.test.jsx
// Project:     Seasonal Entertainment
// Description: The call page's "Games with sign-up open" box (OpenGamesBox.jsx, useOpenGames.js;
//              docs/CALLS.md): shown for a live call shared with the games while a game has an
//              open round, listing only such games in the answer's order; absent (no heading)
//              when the call is not shared, not live, or no game has an open round; Join has no
//              target (same tab); asked again every minute while shown, at once when the share
//              switch changes, and no more once the call stops being eligible or the page is left.
//              In a window under 1000 px wide it is one collapsed line with the game count
//              (aria-expanded), opened and closed by a click; on a wider one, low or not, open at once.
// ============================================================

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../api/http.js';
import OpenGamesBox from './OpenGamesBox.jsx';
import { NARROW_WINDOW_QUERY } from './useNarrowWindow.js';
import { GAMES_REFRESH_MS as REFRESH_MS } from '../api/pollGames.js';

vi.mock('../api/http.js', () => ({ api: vi.fn() }));

const ROUND = {
  title: 'Friday round',
  startsAt: '2030-01-01T19:00:00Z',
  players: 2,
  maxPlayers: 10,
  joinUrl: 'https://games.example.org/rounds/1',
};
const GAMES = [
  { id: 'a', name: 'Quiet Game', openRounds: [] },
  { id: 'b', name: 'Seasonal Bingo Royale', openRounds: [ROUND] },
  { id: 'c', name: 'Seasonal Race', openRounds: [{ ...ROUND, title: 'Sprint' }] },
];
const LIVE_SHARED = { status: 'live', sharedWithGames: true };

// Resolves the pending fetch and its state update.
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

beforeEach(() => {
  vi.useFakeTimers();
  api.mockReset();
  api.mockResolvedValue({ games: GAMES });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('lists the games with an open round of a live shared call, in the answer order', async () => {
  render(<OpenGamesBox call={LIVE_SHARED} version={0} />);
  await settle();
  expect(screen.getByRole('heading', { name: 'Games with sign-up open' })).toBeTruthy();
  const rows = screen.getAllByRole('listitem');
  expect(rows).toHaveLength(2);
  expect(rows[0].textContent).toContain('Seasonal Bingo Royale');
  expect(rows[1].textContent).toContain('Seasonal Race');
  expect(screen.queryByText('Quiet Game')).toBeNull();
  expect(api).toHaveBeenCalledWith('/games');
});

it('Join leads to the round in the same tab: no target attribute', async () => {
  render(<OpenGamesBox call={LIVE_SHARED} version={0} />);
  await settle();
  const join = screen.getByRole('link', { name: 'Join Friday round' });
  expect(join.getAttribute('href')).toBe(ROUND.joinUrl);
  expect(join.hasAttribute('target')).toBe(false);
});

// matchMedia answers the narrow query (useNarrowWindow.js) with `narrow`, and any other query
// (a height one, say) with its opposite: a wide window can be as low as it likes.
const windowOf = (narrow) =>
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query === NARROW_WINDOW_QUERY ? narrow : !narrow,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

it('in a narrow window it is one collapsed line with the count, opened and closed by a click', async () => {
  windowOf(true);
  render(<OpenGamesBox call={LIVE_SHARED} version={0} />);
  await settle();
  const line = screen.getByRole('button', { name: 'Games with sign-up open (2)' });
  expect(line.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  fireEvent.click(line);
  expect(line.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Join Friday round' })).toBeTruthy();
  fireEvent.click(line);
  expect(line.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
});

it('in a wide window, however low, the list is open at once, with no button', async () => {
  windowOf(false);
  render(<OpenGamesBox call={LIVE_SHARED} version={0} />);
  await settle();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});

it.each([
  ['a call not shared with the games', { status: 'live', sharedWithGames: false }],
  ['a call that has ended', { status: 'ended', sharedWithGames: true }],
  ['a call not started yet', { status: 'scheduled', sharedWithGames: true }],
])('renders nothing for %s, and asks nothing', async (_name, call) => {
  const { container } = render(<OpenGamesBox call={call} version={0} />);
  await settle();
  expect(container.innerHTML).toBe('');
  expect(api).not.toHaveBeenCalled();
});

it('renders nothing, not even the heading, when no game has an open round', async () => {
  api.mockResolvedValue({ games: [GAMES[0]] });
  const { container } = render(<OpenGamesBox call={LIVE_SHARED} version={0} />);
  await settle();
  expect(api).toHaveBeenCalledTimes(1);
  expect(container.innerHTML).toBe('');
});

it('asks again every minute and at once when the share switch changed', async () => {
  const { rerender } = render(<OpenGamesBox call={LIVE_SHARED} version={0} />);
  await settle();
  expect(api).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(REFRESH_MS));
  expect(api).toHaveBeenCalledTimes(2);
  rerender(<OpenGamesBox call={LIVE_SHARED} version={1} />);
  await settle();
  expect(api).toHaveBeenCalledTimes(3);
});

it('stops asking when the call stops being eligible, and when the page is left', async () => {
  const { rerender, unmount } = render(<OpenGamesBox call={LIVE_SHARED} version={0} />);
  await settle();
  rerender(<OpenGamesBox call={{ status: 'live', sharedWithGames: false }} version={1} />);
  await settle();
  expect(screen.queryByRole('heading')).toBeNull();
  const asked = api.mock.calls.length;
  await act(() => vi.advanceTimersByTimeAsync(3 * REFRESH_MS));
  expect(api).toHaveBeenCalledTimes(asked);

  rerender(<OpenGamesBox call={LIVE_SHARED} version={2} />);
  await settle();
  unmount();
  const afterLeaving = api.mock.calls.length;
  await act(() => vi.advanceTimersByTimeAsync(3 * REFRESH_MS));
  expect(api).toHaveBeenCalledTimes(afterLeaving);
});
