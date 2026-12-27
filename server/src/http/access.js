// ============================================================
// File:        access.js
// Path:        server/src/http/access.js
// Project:     Seasonal Entertainment
// Description: Deny-by-default authorisation. Every route's FIRST handler must be allow(...)
//              naming who may call it; findUndeclaredRoutes() lists routes that do not, and a
//              test fails on any (pattern of the race game's route-policy drift test).
// ============================================================

import { roleAtLeast } from '@seasonal-entertainment/shared/accountRules.js';
import { sendError } from './errors.js';

const ACCESS = Symbol('access');

// 'public'    anyone, including guests
// 'member'    any signed-in account
// 'organiser' organiser or admin
// 'admin'     admin only
const ACCESS_LEVELS = ['public', 'member', 'organiser', 'admin'];

export function allow(level) {
  if (!ACCESS_LEVELS.includes(level)) throw new Error(`unknown access level "${level}"`);
  const guard = (req, res, next) => {
    if (level === 'public') return next();
    // A member who still has to set up the required 2FA (twofa/gate.js) is told so.
    const missing2fa = req.memberRefusal;
    if (missing2fa) return sendError(res, 403, missing2fa.code, missing2fa.message);
    if (!req.user) return sendError(res, 401, 'not_authenticated', 'Please log in.');
    if (level !== 'member') {
      if (!roleAtLeast(req.user.role, level)) {
        return sendError(res, 403, 'forbidden', 'You are not allowed to do this.');
      }
      // Set by the 2FA gate (twofa/gate.js) when a staff account still lacks 2FA.
      const refusal = req.staffRefusal;
      if (refusal) return sendError(res, 403, refusal.code, refusal.message);
    }
    next();
  };
  guard[ACCESS] = level;
  return guard;
}

// The level a route's guard was made for ('public' ... 'admin'), or undefined for any other
// handler; the route-table tests read it (test/helpers/routeTable.js).
export const accessLevelOf = (handler) => handler?.[ACCESS];

// Walks the app's router tree; returns "METHOD path" for every route whose first handler is
// not an allow(...) guard.
export function findUndeclaredRoutes(app) {
  const missing = [];
  const walk = (stack) => {
    for (const layer of stack) {
      if (layer.route) {
        if (!accessLevelOf(layer.route.stack[0]?.handle)) {
          const methods = Object.keys(layer.route.methods).join(',').toUpperCase();
          missing.push(`${methods} ${layer.route.path}`);
        }
      } else if (layer.handle?.stack) {
        walk(layer.handle.stack);
      }
    }
  };
  walk(app.router.stack);
  return missing;
}
