// ============================================================
// File:        seed.mjs
// Path:        scripts/pictures/seed.mjs
// Project:     Seasonal Entertainment
// Description: Fills the demo site (demo.mjs) with made-up data through the site's own routes:
//              members with the longest allowed names, a long chat with a pinned message, polls
//              with long questions and answers, a full events list, a live and a planned call,
//              an open game round. Reuses the browser tests' admin and member helpers.
// ============================================================

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import Database from 'better-sqlite3';
import { request } from '@playwright/test';
import { BOT_DIR, MEMBERS, ORIGIN, VIEWER, demoEnv } from './settings.mjs';

// Before the e2e helpers load: they read SE_E2E_DIR when imported.
Object.assign(process.env, demoEnv());
const { default: globalSetup } = await import('../../client/e2e/globalSetup.js');
const { ADMIN_STATE } = await import('../../client/e2e/adminState.js');
const { MEMBER_PASSWORD, addMember } = await import('../../client/e2e/members.js');
const { authKeyFor } = await import('../../client/e2e/accountKeys.js');

const HOUR = 60 * 60_000;
const headers = { Origin: ORIGIN };
const context = (options = {}) =>
  request.newContext({ baseURL: ORIGIN, extraHTTPHeaders: headers, ...options });

// A request that must succeed: a wrong field name in this script should stop it, not leave a gap.
async function send(api, method, url, data) {
  const res = await api[method](url, data === undefined ? {} : { data });
  if (!res.ok()) throw new Error(`${method} ${url}: ${res.status()} ${await res.text()}`);
  return res.json();
}

const LINES = [
  'Good morning everyone!',
  'Has anyone tried the new round yet? I lost by one point, which is honestly the worst way to lose.',
  'Yes, twice.',
  'The call on Friday was great. Could we get a recording of the part about mining rates, please?',
  'https://example.org/a/very/long/address/without/any/spaces/that/has/to/wrap/somewhere/or/be/cut?q=seasonal',
  '@Maximiliana_Quartermaine are you hosting tonight?',
  'Supercalifragilisticexpialidocioussupercalifragilisticexpialidocious',
  'I can host.',
  'Two things:\n1. the poll ends tonight\n2. bring your own snacks',
  'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  'See you there 🎉🎉🎉',
  'Does the price page update by itself or do I need to reload it?',
  'It updates by itself.',
];

const long = (text, length) => text.padEnd(length, ' and even more words').slice(0, length).trim();

async function seedChat(people, admin) {
  const ids = [];
  // Five messages per member in ten seconds at most: eight members, five rounds.
  for (let i = 0; i < 36; i += 1) {
    const api = people[i % people.length];
    const body = i === 20 ? long('A very long message about the plans for the season,', 500) : null;
    const made = await send(api, 'post', '/api/chat/rooms/general/messages', {
      body: body ?? LINES[i % LINES.length],
    });
    ids.push(made.message.id);
  }
  await send(admin, 'post', `/api/chat/messages/${ids[20]}/pin`);
}

async function seedPolls(people, admin) {
  const base = { results: 'after_vote', anonymous: false, voters: 'members', endsAt: null };
  const options = Array.from({ length: 10 }, (_, i) =>
    long(`${i + 1}: an answer with as many characters as a poll allows,`, 100)
  );
  const polls = [
    { kind: 'choice', options, question: long('Which of these should we do first,', 200) },
    { kind: 'text', question: long('What would you like to see in the next season,', 200) },
    { kind: 'choice', options: ['Friday', 'Saturday'], question: 'Which day for the call?' },
  ];
  for (const poll of polls) {
    const made = await send(admin, 'post', '/api/polls', { ...base, ...poll });
    const { poll: full } = await send(admin, 'get', `/api/polls/${made.poll.id}`);
    for (const [i, api] of people.entries()) {
      const ballot =
        poll.kind === 'text'
          ? { text: long(`Member ${i}: a long answer in my own words,`, 500) }
          : { options: [full.options[i % Math.min(3, full.options.length)].id] };
      await send(api, 'post', `/api/polls/${made.poll.id}/vote`, ballot);
    }
  }
}

async function seedCalls(people, admin) {
  const live = await send(admin, 'post', '/api/calls', {
    title: long('Friday evening town hall: prices, games and what comes next,', 100),
  });
  await send(admin, 'post', `/api/calls/${live.call.id}/start`);
  // The call's own chat, so its panel on the call page is not empty. Waits out the ten seconds of
  // the sender's rate limit, which the room's messages have just used up.
  await new Promise((resolve) => setTimeout(resolve, 11_000));
  for (const [i, api] of people.slice(0, 6).entries()) {
    await send(api, 'post', `/api/chat/rooms/${live.call.chatRoom}/messages`, { body: LINES[i] });
  }
  for (const [days, title] of [
    [1, 'Saturday game night'],
    [3, long('A planned call with a title as long as a call title may be,', 100)],
  ]) {
    await send(admin, 'post', '/api/calls', {
      title,
      description: long('What we will talk about,', 300),
      scheduledFor: new Date(Date.now() + days * 24 * HOUR).toISOString(),
    });
  }
  return live.call.id;
}

// More events than the fixture's, so the events page and "Up next" are full.
function seedEvents() {
  const db = new Database(path.join(BOT_DIR, 'stannouncebot.db'));
  const stamp = new Date().toISOString();
  const event = db.prepare(
    "INSERT INTO events (name, description, category, image_url, active, created_at, updated_at) VALUES (?, ?, 'sample', NULL, 1, ?, ?)"
  );
  const occurrence = db.prepare(
    "INSERT INTO occurrences (event_id, start_ts_utc, platform, location_url, location_label, source, status, created_at, updated_at) VALUES (?, ?, 'discord', ?, ?, 'generated', 'scheduled', ?, ?)"
  );
  for (let i = 1; i <= 12; i += 1) {
    const name =
      i % 3 === 0
        ? long(`[Sample] Event ${i} with a very long name that goes on,`, 90)
        : `[Sample] Event ${i}`;
    const id = event.run(name, long('A made-up event for the pictures,', 240), stamp, stamp);
    const start = new Date(Date.now() + i * 9 * HOUR).toISOString().replace(/\.\d+Z$/, 'Z');
    const label = i % 4 === 0 ? long('A voice channel with a long name,', 60) : 'Sample channel';
    occurrence.run(id.lastInsertRowid, start, 'https://example.org/event', label, stamp, stamp);
  }
  db.close();
}

// demo.mjs takes about 15 s to answer: asked until the API does, through the page server.
async function siteAnswers() {
  const api = await context();
  for (let second = 0; second < 90; second += 1) {
    const res = await api.get('/api/health').catch(() => null);
    if (res?.ok()) return api.dispose();
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`no demo site on ${ORIGIN}: start scripts/pictures/demo.mjs first`);
}

export async function seed() {
  await siteAnswers();
  await globalSetup({ projects: [{ use: { baseURL: ORIGIN } }] });
  for (const name of MEMBERS) await addMember(name);
  const admin = await context({ storageState: ADMIN_STATE });
  const people = [];
  for (const name of MEMBERS) {
    const api = await context();
    const authKey = await authKeyFor(api, name, MEMBER_PASSWORD);
    await send(api, 'post', '/api/auth/login', { username: name, authKey });
    people.push(api);
  }
  await send(people[MEMBERS.indexOf(VIEWER)], 'put', '/api/profile/about', {
    about: long('I play on Fridays and I am usually the last to leave the call,', 300),
  });
  await seedChat(people, admin);
  await seedPolls(people, admin);
  seedEvents();
  const liveCall = await seedCalls(people, admin);
  const rounds = spawnSync('npm run dev:game-status -- on', {
    stdio: 'inherit',
    shell: true,
    env: demoEnv(),
  });
  if (rounds.status !== 0) throw new Error('dev:game-status failed');
  await Promise.all([admin, ...people].map((api) => api.dispose()));
  return { liveCall };
}
