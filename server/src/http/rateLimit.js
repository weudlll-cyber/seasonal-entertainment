// ============================================================
// File:        rateLimit.js
// Path:        server/src/http/rateLimit.js
// Project:     Seasonal Entertainment
// Description: Builds rate limiters with one answer shape (429 too_many_attempts). Windows
//              and counts come from config.rateLimits, so tests can tighten them. Also the
//              in-handler sliding window (makeWindowLimit) for limits a site setting changes
//              and that are asked in code, not as middleware: chat messages (chat/senderLimit.js)
//              and link-preview fetches (previews/, through makePreviewLimit).
// ============================================================

import { rateLimit } from 'express-rate-limit';
import { sendError } from './errors.js';

// One sliding window: allow(key) is true (and counts) while key has fewer than max events in
// the last windowMs. max is a number or a function read at each call (a site setting).
export function makeWindowLimit({ max, windowMs }) {
  const recent = new Map(); // key -> timestamps inside the window
  const maxNow = typeof max === 'function' ? max : () => max;
  return function allow(key, now = Date.now()) {
    const times = (recent.get(key) ?? []).filter((t) => t > now - windowMs);
    const allowed = times.length < maxNow();
    if (allowed) times.push(now);
    recent.set(key, times);
    // Keep memory flat: drop keys with nothing in their window.
    if (recent.size > 10_000) {
      for (const [k, list] of recent) if (!list.some((t) => t > now - windowMs)) recent.delete(k);
    }
    return allowed;
  };
}

// The limit on link-preview fetches (config.linkPreviews): one window per account and one for
// the whole site, both must allow. The function returned is true (and counts) when this account may
// fetch now. Each call makes its own counters (the room previews and the direct previews keep theirs).
export function makePreviewLimit({ perUser, overall }) {
  const forUser = makeWindowLimit(perUser);
  const forSite = makeWindowLimit(overall);
  return (userId) => forUser(`user:${userId}`) && forSite('all');
}

// The middleware limiter (express-rate-limit), counted per IP by default.
// options.keyGenerator: per user instead of per IP (authenticated routes, as in the race
//                       game: colleagues behind one address must not lock each other out)
// options.failedOnly:   only failed attempts count (login, password change)
// options.succeeded:    (req, res) => whether the request succeeded, for failedOnly routes that
//                       answer failures with a redirect (the Discord callback), not a 4xx
// options.onLimit:      (req, res) => the answer when limited, instead of the JSON 429 (a
//                       browser navigation is better answered with a redirect)
export function makeLimiter({ windowMs, max }, options = {}) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: options.failedOnly === true,
    ...(options.succeeded && { requestWasSuccessful: options.succeeded }),
    ...(options.keyGenerator && { keyGenerator: options.keyGenerator }),
    handler:
      options.onLimit ??
      ((_req, res) =>
        sendError(res, 429, 'too_many_attempts', 'Too many attempts. Please try again later.')),
  });
}
