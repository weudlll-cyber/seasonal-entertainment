// ============================================================
// File:        registrationOpen.js
// Path:        server/src/accounts/registrationOpen.js
// Project:     Seasonal Entertainment
// Description: The "Registration open" setting (accounts.registrationOpen) as one question and
//              one route guard: isRegistrationOpen(db), and registrationOpen(db), the middleware
//              both sign-up routes (email and password: routes.js; Discord: discord/routes.js)
//              answer 403 registration_closed through. The first admin's bootstrap
//              (bootstrap.js) is separate. Moved out of the two routes when the nightly copy
//              check found the same block in both (decided 2026-12-16).
// ============================================================

import { sendError } from '../http/errors.js';
import { getSetting } from '../settings/store.js';

export const isRegistrationOpen = (db) => Boolean(getSetting(db, 'accounts.registrationOpen'));

export const registrationOpen = (db) => (_req, res, next) => {
  if (isRegistrationOpen(db)) return next();
  return sendError(res, 403, 'registration_closed', 'Registration is closed at the moment.');
};
