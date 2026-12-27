// ============================================================
// File:        apiStubs.js
// Path:        client/e2e/apiStubs.js
// Project:     Seasonal Entertainment
// Description: The API answers the layout, speed and prices specs stub in the browser (the run
//              has no price bot and other specs leave calls and polls behind): one place for the
//              shapes of a price card, the price, calls, games, polls-summary and glimpse
//              answers, and stubHome(), the fullest home's five answers. A spec passes only what
//              differs (a card's `at`, `spark`, `change24h`; the answer's `miningRates`).
// ============================================================

// One token's price as /api/prices and /api/reference-prices list it.
export const priceCard = (token, price, { at = 1, change24h = 0, spark = [] } = {}) => ({
  token,
  price,
  at,
  change24h,
  spark,
});

// /api/prices (with the season's miningRates) and /api/reference-prices (without).
export const pricesAnswer = (prices, miningRates) => ({
  ok: true,
  connected: true,
  ...(miningRates && { miningRates }),
  prices,
});

export const gamesAnswer = (games) => ({ ok: true, games });

// /api/calls: `extra` adds what the signed-in caller also gets (canManage).
export const callsAnswer = (upcoming, extra = {}) => ({
  ok: true,
  configured: true,
  ...extra,
  calls: { live: [], upcoming, recent: [] },
  reminders: [],
});

// /api/polls/summary: the newest open poll (or none) and how many the member has not voted in.
export const pollsSummary = (poll = null) => ({ ok: true, unvoted: poll ? 1 : 0, newest: poll });

// A room message as /api/chat/glimpse lists it.
export const glimpseMessage = (id, author, body) => ({
  id,
  author,
  body,
  kind: 'text',
  file: null,
  createdAt: new Date().toISOString(),
});

export const glimpse = (messages, online) => ({ ok: true, online, room: 'general', messages });

// Answers the browser's request for /api/<path> with this JSON.
export const answer = (page, path, json) =>
  page.route(`**/api/${path}`, (route) => route.fulfill({ json }));

// The fullest home (as the run's admin): prices, games, planned calls, the poll box (or none)
// and the chat glimpse, whatever other specs leave behind.
export async function stubHome(page, { prices, games, upcoming, poll, messages, online }) {
  await answer(page, 'polls/summary', pollsSummary(poll));
  await answer(page, 'games', gamesAnswer(games));
  await answer(page, 'prices', pricesAnswer(prices));
  await answer(page, 'calls', callsAnswer(upcoming, { canManage: true }));
  await answer(page, 'chat/glimpse', glimpse(messages, online));
}
