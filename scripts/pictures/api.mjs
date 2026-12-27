// ============================================================
// File:        api.mjs
// Path:        scripts/pictures/api.mjs
// Project:     Seasonal Entertainment
// Description: The demo site's API for the picture scripts (seed.mjs, stage.mjs, chatViews.mjs):
//              a request that must succeed, and a request context signed in as one demo member.
// ============================================================

import { request } from '@playwright/test';
import { ORIGIN } from './settings.mjs';

// A request that must succeed: a wrong field name in a script should stop it, not leave a gap.
export async function send(api, method, url, data) {
  const res = await api[method](url, data === undefined ? {} : { data });
  if (!res.ok()) throw new Error(`${method} ${url}: ${res.status()} ${await res.text()}`);
  return res.json();
}

// A request context signed in as the demo member `name`. The e2e helpers read SE_E2E_DIR when
// imported, so they load here, after the caller has set the demo environment.
export async function signedInApi(name) {
  const { MEMBER_PASSWORD } = await import('../../client/e2e/members.js');
  const { authKeyFor } = await import('../../client/e2e/accountKeys.js');
  const api = await request.newContext({ baseURL: ORIGIN, extraHTTPHeaders: { Origin: ORIGIN } });
  const authKey = await authKeyFor(api, name, MEMBER_PASSWORD);
  await send(api, 'post', '/api/auth/login', { username: name, authKey });
  return api;
}
