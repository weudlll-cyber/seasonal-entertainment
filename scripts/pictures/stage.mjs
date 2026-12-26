// ============================================================
// File:        stage.mjs
// Path:        scripts/pictures/stage.mjs
// Project:     Seasonal Entertainment
// Description: Puts people into the demo site's live call for the pictures: the admin and three
//              long-named members on the stage (microphones on, their figures as tiles), three
//              more listening with raised hands. Their pages stay open until close(). endCall()
//              and endNext() end the live call and the next planned one, for the home without
//              a live call.
// ============================================================

import { request } from '@playwright/test';
import './env.mjs';
import { ADMIN_STATE } from '../../client/e2e/adminState.js';
import { ORIGIN } from './settings.mjs';

// members: MEMBERS; the viewer (first) joins only in the pictures themselves.
export async function joinCall(browser, callId, signIn, members) {
  const admin = await request.newContext({
    baseURL: ORIGIN,
    extraHTTPHeaders: { Origin: ORIGIN },
    storageState: ADMIN_STATE,
  });
  const contexts = [];
  async function join(state) {
    const own = await browser.newContext({ baseURL: ORIGIN, storageState: state });
    contexts.push(own);
    const page = await own.newPage();
    await page.goto(`/calls/${callId}`);
    const joined = page.waitForResponse((r) => r.url().endsWith(`/api/calls/${callId}/join`));
    await page.getByRole('button', { name: 'Join call' }).click();
    const { identity } = await (await joined).json();
    return { page, identity };
  }

  // Staff starts on the stage.
  const host = await join(ADMIN_STATE);
  await host.page.getByRole('button', { name: 'Unmute microphone' }).click();
  for (const name of members.slice(1, 4)) {
    const person = await join(await signIn(name));
    await person.page.waitForTimeout(1500);
    const res = await admin.post(`/api/calls/${callId}/stage/${person.identity}`);
    if (!res.ok()) throw new Error(`stage ${name}: ${res.status()} ${await res.text()}`);
    await person.page.getByRole('button', { name: 'Unmute microphone' }).click();
  }
  for (const name of members.slice(4, 7)) {
    const person = await join(await signIn(name));
    await person.page.getByRole('button', { name: 'Raise hand' }).click();
  }
  const succeed = async (request_) => {
    const res = await request_;
    if (!res.ok()) throw new Error(`${res.url()}: ${res.status()} ${await res.text()}`);
    return res.json();
  };
  const endCall = (id) => succeed(admin.post(`/api/calls/${id}/end`));
  return {
    endCall,
    // Starts and ends the planned call that is next, so the one after it takes its place.
    async endNext() {
      const { calls } = await succeed(admin.get('/api/calls'));
      const [next] = calls.upcoming; // soonest first
      await succeed(admin.post(`/api/calls/${next.id}/start`));
      await endCall(next.id);
    },
    async close() {
      await Promise.all(contexts.map((own) => own.close()));
      await admin.dispose();
    },
  };
}
