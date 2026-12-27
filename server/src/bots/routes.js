// ============================================================
// File:        routes.js
// Path:        server/src/bots/routes.js
// Project:     Seasonal Entertainment
// Description: Public reads of the owner's bot data (docs/BOTS.md), guests included:
//              GET /api/prices (latest prices, 24-hour change, sparkline, and the price bot's
//              mining rates for the fair price and the converter, miningRates.js), GET
//              /api/prices/:token?range= (history: 24h, 7d, 30d, 1y, all; at most 500 points)
//              and GET /api/bot-events?from=&to= (the event bot's occurrences in a window of at
//              most eight days, widened to whole minutes), each with its event's image on this site when there is one
//              (images.js). A bot whose file is not configured answers connected: false.
//              Answers are cached in memory (config.bots.cacheMs) and rate limited per address.
// ============================================================

import express from 'express';
import { DAY_MS, MINUTE_MS } from '@seasonal-entertainment/shared/time.js';
import { allow } from '../http/access.js';
import { sendError } from '../http/errors.js';
import { makeLimiter } from '../http/rateLimit.js';
import { cachedRead, readBotDb } from './botDb.js';
import { botOccurrences } from './events.js';
import { createBotImages } from './images.js';
import { readMiningRates } from './miningRates.js';
import { PRICE_RANGES, PRICE_TOKENS, latestPrices, priceHistory } from './prices.js';

const MAX_WINDOW_MS = 8 * DAY_MS; // a week in any time zone, with room for DST

// chatImages: the chat area's image fetch and media address (chat/mount.js); imageNetwork:
// how event images are fetched (bots/images.js), the real internet when undefined.
export function botRoutes(config, chatImages, imageNetwork) {
  const { priceDb, eventDb, miningRates: ratesFile, cacheMs } = config.bots;
  const cached = cachedRead(cacheMs);
  const images = createBotImages(config, chatImages, imageNetwork);
  const limit = makeLimiter(config.rateLimits.botRead);

  // The bot's answer, or 503 when its file cannot be read now (missing, locked, replaced). The
  // reason goes to the log only; failures are not cached, so the next request tries again.
  function answer(res, file, key, read, shape) {
    try {
      res.json({ ok: true, connected: true, ...shape(cached(key, () => readBotDb(file, read))) });
    } catch (err) {
      console.error(`[bots] cannot read ${file}: ${err.message}`);
      sendError(res, 503, 'bot_unavailable', 'This data cannot be read right now.');
    }
  }

  // The mining rates, re-read at most every cacheMs (5 minutes); null when not configured,
  // missing or invalid. The reason is logged once per reason, not on every read.
  let lastProblem = null;
  const miningRates = () =>
    ratesFile
      ? cached('mining-rates', () => {
          try {
            const rates = readMiningRates(ratesFile);
            lastProblem = null;
            return rates;
          } catch (err) {
            if (err.message !== lastProblem) console.error(`[bots] ${ratesFile}: ${err.message}`);
            lastProblem = err.message;
            return null;
          }
        })
      : null;

  const prices = express.Router();
  prices.get('/', allow('public'), limit, (_req, res) => {
    if (!priceDb) {
      return res.json({ ok: true, connected: false, prices: [], miningRates: miningRates() });
    }
    answer(res, priceDb, 'latest', latestPrices, (list) => ({
      prices: list,
      miningRates: miningRates(),
    }));
  });
  prices.get('/:token', allow('public'), limit, (req, res) => {
    const { token } = req.params;
    const range = req.query.range ?? '7d';
    if (!PRICE_TOKENS.includes(token)) return sendError(res, 404, 'not_found', 'No such token.');
    if (!Object.hasOwn(PRICE_RANGES, range))
      return sendError(res, 400, 'invalid_range', 'Range is one of 24h, 7d, 30d, 1y, all.');
    if (!priceDb) return res.json({ ok: true, connected: false, token, range, points: [] });
    answer(
      res,
      priceDb,
      `history:${token}:${range}`,
      (db) => priceHistory(db, token, range),
      (points) => ({ token, range, points })
    );
  });

  const events = express.Router();
  events.get('/', allow('public'), limit, (req, res) => {
    const from = Number(req.query.from);
    const to = Number(req.query.to);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to <= from)
      return sendError(res, 400, 'invalid_window', 'from and to are times in milliseconds.');
    if (to - from > MAX_WINDOW_MS)
      return sendError(res, 400, 'invalid_window', 'The window is at most eight days.');
    if (!eventDb) return res.json({ ok: true, connected: false, occurrences: [] });
    // The window widens to whole minutes (the start down, the end up), so no event at an edge
    // drops out and every request of one minute shares one cached read of the bot's file.
    const start = Math.floor(from / MINUTE_MS) * MINUTE_MS;
    const end = Math.ceil(to / MINUTE_MS) * MINUTE_MS;
    answer(
      res,
      eventDb,
      `events:${start}:${end}`,
      (db) => botOccurrences(db, start, end),
      // The image's address on this site, looked up per answer (not cached with the rows):
      // an image fetched meanwhile shows at once. The bot's own URL is never passed on.
      (occurrences) => ({
        occurrences: occurrences.map(({ imageUrl, ...o }) => ({
          ...o,
          image: images.lookup(imageUrl),
        })),
      })
    );
  });

  return { prices, events };
}
