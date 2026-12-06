// ============================================================
// File:        adminAuthorizeRoutes.js
// Path:        server/src/bots/adminAuthorizeRoutes.js
// Project:     Seasonal Entertainment
// Description: The host's nginx asks these (auth_request) before every request to an embedded bot
//              admin page (docs/BOTS.md; docs/AUTH.md), one route per bot, built by the same
//              factory: GET /api/bot-admin/authorize for the event bot's page at /bot-admin/
//              (an organiser or admin; BOT_ADMIN_EMBEDDED=1) and GET /api/price-bot-admin/authorize
//              for the price bot's page at /price-bot-admin/ (an admin only, decided 2026-12-06;
//              PRICE_BOT_ADMIN_EMBEDDED=1). 204 with X-Acting-User for who passes the staff 2FA
//              gate; the usual 401/403 otherwise. A state change (X-Original-Method POST, PUT,
//              PATCH, DELETE) also needs this site's Origin, the CSRF rule, and writes one audit
//              entry (bot_admin.change / price_bot_admin.change). Off: 404. Every answer is
//              Cache-Control: no-store. A bot's token never reaches the site.
// ============================================================

import express from 'express';
import { recordAudit } from '../audit/auditLog.js';
import { allow } from '../http/access.js';
import { isStateChanging, originRefusal } from '../http/csrf.js';
import { sendError } from '../http/errors.js';

// Methods that only read: let through without an audit entry.
const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
// An audit entry keeps at most this much of the path (nginx's $request_uri has no limit here).
const PATH_MAX = 300;

// The path of nginx's X-Original-URI: never its query string (it may carry values the audit log
// must not keep), and never more than PATH_MAX characters.
const originalPath = (req) => (req.get('x-original-uri') ?? '').split(/[?#]/)[0].slice(0, PATH_MAX);

// The route for one bot. options: enabled(config), the lowest role (allow's), the audit action
// and target type.
function authorizeRoutes(db, config, { enabled, role, action, targetType }) {
  const router = express.Router();

  // Before the guard, so its 401/403 are not cached either; off, nothing here exists.
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!enabled(config)) return sendError(res, 404, 'not_found', 'No such API endpoint.');
    next();
  });

  // allow(role) is the site's own rule: signed in (a locked account's session has already
  // ended, http/session.js), that role or above, and the staff 2FA gate passed.
  router.get('/authorize', allow(role), (req, res) => {
    const method = (req.get('x-original-method') ?? '').toUpperCase();
    if (isStateChanging(method)) {
      // The browser's own Origin, carried by nginx: a foreign page cannot make a signed-in
      // organiser change the bot (the same rule as every state change on the site).
      const refusal = originRefusal(req, config);
      if (refusal) return sendError(res, 403, refusal.code, refusal.message);
      // Who changed what: the method and the path only, never a body or a header.
      recordAudit(db, req.user, {
        action,
        targetType,
        targetId: originalPath(req),
        after: { method },
      });
    } else if (!READS.has(method)) {
      // Fail closed: without nginx's method the request could be a change nobody checked.
      return sendError(res, 403, 'method_unknown', 'Request refused: unknown method.');
    }
    res.set('X-Acting-User', req.user.username);
    res.status(204).end();
  });

  return router;
}

export const botAdminRoutes = (db, config) =>
  authorizeRoutes(db, config, {
    enabled: (c) => c.botAdminEmbedded,
    role: 'organiser',
    action: 'bot_admin.change',
    targetType: 'bot_admin',
  });

// Admins only: the owner's decision of 2026-12-06 (organisers may not use the price bot's page).
export const priceBotAdminRoutes = (db, config) =>
  authorizeRoutes(db, config, {
    enabled: (c) => c.priceBotAdminEmbedded,
    role: 'admin',
    action: 'price_bot_admin.change',
    targetType: 'price_bot_admin',
  });
