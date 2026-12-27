// ============================================================
// File:        safetyMarks.js
// Path:        server/src/keys/safetyMarks.js
// Project:     Seasonal Entertainment
// Description: /api/keys/safety-marks, members only, always the session's own account: the one
//              sealed blob of the safety numbers the member marked as verified (docs/CHAT.md,
//              "Safety numbers", decided 2026-12-27). The browser seals it with a key derived
//              from the private key; the server stores and returns it as it is, cannot open it
//              and so never learns who verified whom. A blob is at most SAFETY_MARKS_MAX
//              characters and needs the account to have a key. Limited per account
//              (rateLimits.safetyMarks); the embedded chat's token reaches no /keys path.
// ============================================================

import express from 'express';
import { SAFETY_MARKS_MAX, boundedBase64 } from '@seasonal-entertainment/shared/cryptoFormat.js';
import { allow } from '../http/access.js';
import { sendError } from '../http/errors.js';
import { makeLimiter } from '../http/rateLimit.js';
import { validBody } from '../http/validate.js';
import { currentKeyId, sealedMarks, storeSealedMarks } from './store.js';

export function safetyMarkRoutes(db, config) {
  const router = express.Router();
  const perUser = makeLimiter(config.rateLimits.safetyMarks, {
    keyGenerator: (req) => `user:${req.user.id}`,
  });

  // sealed: the blob, or null when the member has none (a new member, or a new key pair).
  router.get('/', allow('member'), perUser, (req, res) => {
    res.json({ ok: true, sealed: sealedMarks(db, req.user.id) });
  });

  router.put('/', allow('member'), perUser, (req, res) => {
    const input = validBody(req, res, {
      sealed: boundedBase64('Sealed marks', SAFETY_MARKS_MAX),
    });
    if (!input) return;
    if (currentKeyId(db, req.user.id) === null) {
      return sendError(res, 409, 'no_key', 'This account has no key yet.');
    }
    storeSealedMarks(db, req.user.id, input.sealed);
    res.json({ ok: true });
  });

  return router;
}
