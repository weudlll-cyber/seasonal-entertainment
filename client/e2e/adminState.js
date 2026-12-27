// ============================================================
// File:        adminState.js
// Path:        client/e2e/adminState.js
// Project:     Seasonal Entertainment
// Description: Where the e2e run's admin login is kept (inside the run's temporary directory)
//              and who that admin is. Specs acting as admin use test.use({ storageState });
//              adminApi gives the ones that call the API from the test itself that login as a
//              request context.
// ============================================================

import { request } from '@playwright/test';
import path from 'node:path';

export const ADMIN = {
  username: 'e2eadmin',
  email: 'e2eadmin@example.org',
  password: 'correct-horse-1',
};

export const ADMIN_STATE = path.join(process.env.SE_E2E_DIR, 'admin-state.json');

// A request context signed in as the admin; the Origin header is what the CSRF check needs.
// The caller disposes it where it matters.
export const adminApi = (baseURL) =>
  request.newContext({ baseURL, storageState: ADMIN_STATE, extraHTTPHeaders: { Origin: baseURL } });
