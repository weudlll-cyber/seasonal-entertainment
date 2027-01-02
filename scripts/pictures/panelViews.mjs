// ============================================================
// File:        panelViews.mjs
// Path:        scripts/pictures/panelViews.mjs
// Project:     Seasonal Entertainment
// Description: The screens that need more than a page address (shoot.mjs): the three dialogs
//              (recording consent, a new device wants access, the recovery offer) and the admin
//              pages that hold kit Panels (embedding, chat with a reported conversation). Each
//              dialog is brought up by what brings it up on the site: the join answer of a call
//              that is being recorded (the one answer the page gets from the picture tool, as the
//              call server records nothing here), a key request from another device of the member
//              (the server's own route), the first login of a member with no key pair. The report
//              of a private conversation is written in a browser, as its messages are encrypted.
// ============================================================

import './env.mjs';
import { addMember, MEMBER_PASSWORD } from '../../client/e2e/members.js';
import { send, signedInApi } from './api.mjs';
import { directConversation } from './chatViews.mjs';
import { MEMBERS, ORIGIN, VIEWER } from './settings.mjs';

const PARTNER = MEMBERS[1];
// A new device's one-time public key: 32 bytes in standard base64, as the route asks.
const NEW_DEVICE_KEY = Buffer.alloc(32, 7).toString('base64');

// The viewer reports the partner's first private message and shares it with the moderators, so the
// admin chat page lists a report with shared copies.
export async function reportConversation(browser, logIn) {
  const own = await browser.newContext({ baseURL: ORIGIN });
  await logIn(own, VIEWER);
  const page = await own.newPage();
  await page.goto('/chat');
  await directConversation(page);
  const message = page
    .getByRole('list', { name: `Private messages with ${PARTNER}` })
    .getByRole('listitem')
    .filter({ hasText: 'Hi! Are you hosting on Friday?' })
    .first();
  await message.getByRole('button', { name: `Actions for the message from ${PARTNER}` }).click();
  await message.getByRole('menuitem', { name: 'Report' }).click();
  const dialog = page.getByRole('dialog', { name: `Report a message from ${PARTNER}` });
  await dialog.getByLabel('Reason').fill('Insults in the chat, with the message.');
  await dialog.getByLabel('Share the selected messages with the moderators').check();
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await own.close();
}

// The recording question: a join the server answers with "recording_consent".
async function recordingQuestion(page) {
  await page.route('**/api/calls/*/join', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: false,
        error: 'recording_consent',
        message: 'This call is being recorded.',
      }),
    })
  );
  await page.getByRole('button', { name: 'Join call' }).click();
  await page.getByRole('dialog', { name: 'This call is being recorded' }).waitFor();
}

// The first login of a member that has no key pair: the recovery offer comes, and stays. The name
// is the window's own (a letter and the theme), the same on both sides of a comparison.
async function recoveryOffer(page, window) {
  const name = `offer${window.letter}${window.theme}`;
  await addMember(name);
  const main = page.getByRole('main');
  await main.getByLabel('Username').fill(name);
  await main.getByLabel('Password').fill(MEMBER_PASSWORD);
  await main.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('dialog', { name: 'Protect your private messages' }).waitFor();
}

// The screens: `member` (signed in as the viewer), `fresh` (a member of its own, made for the
// picture) and `admin` (the admin's session) name the browser a screen is taken in.
export function panelScreens(liveCall) {
  let otherDevice = null;
  return [
    {
      name: 'dialog-recording',
      url: `/calls/${liveCall}`,
      member: true,
      single: true,
      open: recordingQuestion,
    },
    {
      name: 'dialog-device',
      url: '/',
      member: true,
      single: true,
      open: async (page) => {
        otherDevice ??= await signedInApi(VIEWER);
        await send(otherDevice, 'post', '/api/keys/handover', { publicKey: NEW_DEVICE_KEY });
        await page.getByRole('dialog', { name: 'A new device wants access' }).waitFor();
      },
    },
    { name: 'dialog-recovery', url: '/login', fresh: true, single: true, open: recoveryOffer },
    { name: 'admin-embedding', url: '/admin/embedding', admin: true },
    {
      name: 'admin-chat',
      url: '/admin/chat',
      admin: true,
      open: async (page) => {
        await page.getByRole('button', { name: 'Show shared messages' }).first().click();
        await page.getByRole('list', { name: 'Shared messages' }).waitFor();
      },
    },
  ];
}
