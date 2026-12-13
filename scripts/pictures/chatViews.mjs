// ============================================================
// File:        chatViews.mjs
// Path:        scripts/pictures/chatViews.mjs
// Project:     Seasonal Entertainment
// Description: The chat states a picture needs beyond opening a page (shoot.mjs): messages that
//              arrive while the reader has scrolled up ("New messages" shows), private messages
//              written in browsers (end to end encrypted, so no script can make them), and the
//              member search.
// ============================================================

import { request } from '@playwright/test';
import { MEMBERS, ORIGIN, VIEWER } from './settings.mjs';

const { MEMBER_PASSWORD } = await import('../../client/e2e/members.js');
const { authKeyFor } = await import('../../client/e2e/accountKeys.js');

const PARTNER = MEMBERS[1];
const DM_LINES = [
  'Hi! Are you hosting on Friday?',
  'I have the list of questions from last time, all of them, including the ones about mining rates that nobody answered.',
  'https://example.org/a/very/long/address/without/any/spaces/that/has/to/wrap/somewhere?q=seasonal',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
];

// Logged-in request contexts for the members who post while a picture is taken: in turn, or the
// one named by as (its place among them: 0 the longest name, 3 to 5 the short ones).
export async function posters() {
  const apis = [];
  for (const name of MEMBERS.slice(1, 7)) {
    const api = await request.newContext({ baseURL: ORIGIN, extraHTTPHeaders: { Origin: ORIGIN } });
    const authKey = await authKeyFor(api, name, MEMBER_PASSWORD);
    await api.post('/api/auth/login', { data: { username: name, authKey } });
    apis.push(api);
  }
  let next = 0;
  return async (body, as) => {
    const api = apis[as ?? next++ % apis.length];
    const res = await api.post('/api/chat/rooms/general/messages', { data: { body } });
    if (!res.ok()) throw new Error(`post: ${res.status()} ${await res.text()}`);
  };
}

const scrollUp = (list) =>
  list.evaluate((element) => {
    element.scrollTop = 0;
    element.dispatchEvent(new Event('scroll'));
  });

// Scrolls the room's list up, lets a message arrive and waits for the button.
export async function newMessages(page, post) {
  const list = page.getByRole('list', { name: 'Messages in General' }).last();
  // Filled first: a list scrolled while still empty jumps to the newest once it fills.
  await list.getByRole('listitem').first().waitFor();
  await page.waitForTimeout(1500);
  await scrollUp(list);
  await page.waitForTimeout(500);
  await post('A message that arrives while you read further up.');
  await page.getByRole('button', { name: 'New messages' }).last().waitFor();
}

// The private conversation a page shows, written into as its member.
async function write(page, lines) {
  const field = page.getByLabel('Message', { exact: true });
  for (const line of lines) {
    await field.fill(line);
    await page.getByRole('button', { name: 'Send' }).click();
    // Five messages in ten seconds at most.
    await page.waitForTimeout(2200);
  }
}

async function openWith(page, name) {
  await page.goto('/chat');
  await page.getByRole('tab', { name: /^Direct/ }).click();
  await page.getByRole('combobox', { name: 'Find a member' }).fill(name.slice(0, 6));
  await page.getByRole('option', { name: new RegExp(name.slice(0, 6)) }).click();
}

// Conversations of the viewer with the longest-named members; returns the partner's page, which
// stays open so that a new message can arrive during a picture.
export async function privateMessages(browser, logIn) {
  const open = async (name) => {
    const own = await browser.newContext({ baseURL: ORIGIN });
    await logIn(own, name);
    return own.newPage();
  };
  // The viewer logs in once first: without a key of their own nobody can write to them.
  await open(VIEWER);
  const other = await open(MEMBERS[2]);
  await openWith(other, VIEWER);
  await write(other, ['A short one.']);
  const partner = await open(PARTNER);
  await openWith(partner, VIEWER);
  await write(partner, [...DM_LINES, ...DM_LINES]);
  return { partner, send: (line) => write(partner, [line]) };
}

export async function directList(page) {
  await page.getByRole('tab', { name: /^Direct/ }).click();
  await page.getByRole('list', { name: 'Private conversations' }).waitFor();
}

export async function directConversation(page) {
  await directList(page);
  await page.getByRole('button', { name: new RegExp(`^${PARTNER}`) }).click();
  await page.getByRole('list', { name: `Private messages with ${PARTNER}` }).waitFor();
  await page.waitForTimeout(1500);
}

export async function directNew(page, send) {
  await directConversation(page);
  await scrollUp(page.getByRole('list', { name: `Private messages with ${PARTNER}` }));
  await page.waitForTimeout(500);
  await send('One more while you read further up.');
  await page.getByRole('button', { name: 'New messages' }).waitFor();
}

export async function memberSearch(page) {
  await page.getByRole('tab', { name: /^Direct/ }).click();
  await page.getByRole('combobox', { name: 'Find a member' }).fill('er');
  await page.getByRole('option').first().waitFor();
}
