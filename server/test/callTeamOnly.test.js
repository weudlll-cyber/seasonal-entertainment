// ============================================================
// File:        callTeamOnly.test.js
// Path:        server/test/callTeamOnly.test.js
// Project:     Seasonal Entertainment
// Description: Team-only calls (docs/CALLS.md, "Team-only calls"; calls/team.js; decided
//              2026-12-04). One list, each place that reads a call or anything belonging to it,
//              for the team (an organiser), a plain member and a guest: every route with the
//              call's id answers a non-team asker exactly as it answers a call that does not
//              exist (so its existence is not revealed); the lists, the LIVE badge, the
//              recordings archive, one recording and its image, the shared-call read the games
//              use (and its cache header), the call's polls and its chat room, the recap's
//              sources and the push. Who may create one, that "Open to everyone" is one way,
//              audited and for the team only, and that an older database gets the column.
// ============================================================

import { rmSync } from 'node:fs';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { callRoomSlug } from '@seasonal-entertainment/shared/callRoom.js';
import { CALLS_SCHEMA, migrateCalls } from '../src/calls/schema.js';
import { findPreview } from '../src/calls/recordingPreview.js';
import { findListedRecording } from '../src/calls/recordings.js';
import { listCalls } from '../src/calls/store.js';
import { recentRecordings } from '../src/recap/sources.js';
import { auditActions } from './helpers/chat.js';
import { organiser, recordingApp } from './helpers/calls.js';
import { registerUser } from './helpers/testApp.js';

let t;
let dir;
afterEach(() => {
  t?.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

const MISSING = 999_999;
const CHOICE = {
  question: 'Which day suits you?',
  kind: 'choice',
  options: ['Friday', 'Saturday'],
  multiple: false,
  otherText: false,
  results: 'after_vote',
  anonymous: false,
  voters: 'members',
};

// An app with recording on, the team (an organiser), a plain member and a guest, one team-only
// call that is live, shared with the games, recorded once and has a poll, and one public call.
async function world() {
  const started = recordingApp();
  t = started.t;
  dir = started.dir;
  const olga = await organiser(t);
  const mia = (await registerUser(t, 'mia')).agent;
  const guest = t.client();
  const made = await olga
    .post('/api/calls')
    .send({ title: 'Staff call', teamOnly: true, sharedWithGames: true });
  const team = made.body.call;
  await olga.post(`/api/calls/${team.id}/start`);
  await olga.post(`/api/calls/${team.id}/recording/start`);
  await olga.post(`/api/calls/${team.id}/recording/stop`);
  const rid = t.db.prepare('SELECT id FROM call_recordings').get().id;
  const poll = (await olga.post('/api/polls').send({ ...CHOICE, callId: team.id })).body.poll;
  const open = (await olga.post('/api/calls').send({ title: 'Open call' })).body.call;
  await olga.post(`/api/calls/${open.id}/start`);
  return { olga, mia, guest, team, open, rid, poll, service: started.service };
}

// What an asker gets: its status and body.
const answer = async (agent, method, url) => {
  const res = await agent[method](url);
  return { status: res.status, body: res.body };
};
const titles = (lists) => Object.values(lists).flatMap((list) => list.map((c) => c.title));

// Every route with a call's id (the recordings and chapters under it too). The call's id and a
// recording's id go in; nothing here is allowed to change anything for a non-team asker.
// The third value: who gets as far as the call's lookup ('all' askers, or members only); the
// answer there must be a 404. The other rows are refused by role before the lookup.
const BY_ID = [
  ['get', (c) => `/api/calls/${c}`, 'all'],
  ['get', (c) => `/api/calls/${c}/recordings`, 'all'],
  ['get', (c, r) => `/api/calls/${c}/recordings/${r}/video`, 'all'],
  ['get', (c) => `/api/calls/${c}/calendar.ics`, 'all'],
  ['post', (c) => `/api/calls/${c}/join`, 'member'],
  ['post', (c) => `/api/calls/${c}/hand`, 'member'],
  ['put', (c) => `/api/calls/${c}/reminder`, 'member'],
  ['delete', (c) => `/api/calls/${c}/reminder`, 'member'],
  ['post', (c) => `/api/calls/${c}/start`],
  ['post', (c) => `/api/calls/${c}/end`],
  ['post', (c) => `/api/calls/${c}/open`],
  ['delete', (c) => `/api/calls/${c}`],
  ['put', (c) => `/api/calls/${c}/shared`],
  ['put', (c) => `/api/calls/${c}/event`],
  ['put', (c) => `/api/calls/${c}/spotlight`],
  ['post', (c) => `/api/calls/${c}/spotlight/self`],
  ['post', (c) => `/api/calls/${c}/spotlight/share`],
  ['post', (c) => `/api/calls/${c}/stage/p-x`],
  ['delete', (c) => `/api/calls/${c}/stage/p-x`],
  ['post', (c) => `/api/calls/${c}/mute/p-x`],
  ['post', (c) => `/api/calls/${c}/recording/start`],
  ['post', (c) => `/api/calls/${c}/recording/stop`],
  ['delete', (c, r) => `/api/calls/${c}/recordings/${r}`],
  ['post', (c, r) => `/api/calls/${c}/recordings/${r}/chapters`],
  ['delete', (c, r) => `/api/calls/${c}/recordings/${r}/preview`],
];

describe('every route with the call id', () => {
  it('answers a member and a guest as for a call that does not exist', async () => {
    const { mia, guest, team, rid } = await world();
    for (const [who, agent] of [
      ['member', mia],
      ['guest', guest],
    ]) {
      for (const [method, url, reach] of BY_ID) {
        const hidden = await answer(agent, method, url(team.id, rid));
        const missing = await answer(agent, method, url(MISSING, rid));
        // A route this asker may use looks the call up, so the shared answer is a 404; the
        // others refuse by role first, and equal answers there prove nothing.
        if (reach === 'all' || (reach === 'member' && who === 'member')) {
          expect({ method, url: url(team.id, rid), status: hidden.status }).toMatchObject({
            status: 404,
          });
        }
        expect({ who, method, url: url(team.id, rid), ...hidden }).toEqual({
          who,
          method,
          url: url(team.id, rid),
          ...missing,
        });
      }
    }
    // Nothing changed behind those answers.
    expect(t.db.prepare('SELECT status, team_only FROM calls WHERE id = ?').get(team.id)).toEqual({
      status: 'live',
      team_only: 1,
    });
  });

  it('the team sees it: the page, its recordings, the poll', async () => {
    const { olga, team, rid } = await world();
    const page = await olga.get(`/api/calls/${team.id}`);
    expect(page.status).toBe(200);
    expect(page.body.call).toMatchObject({ title: 'Staff call', teamOnly: true });
    expect((await olga.get(`/api/calls/${team.id}/recordings`)).body.recordings).toHaveLength(1);
    expect((await olga.get(`/api/calls/${team.id}/recordings/${rid}/video`)).status).toBe(200);
    const join = await olga.post(`/api/calls/${team.id}/join`).send({});
    expect(join.status).toBe(200);
    expect(join.body.token).toEqual(expect.any(String));
  });
});

describe('lists, the badge, the archive', () => {
  it('leave a team-only call out for members and guests, show it to the team', async () => {
    const { olga, mia, guest } = await world();
    for (const agent of [mia, guest]) {
      const lists = (await agent.get('/api/calls')).body.calls;
      expect(titles(lists)).toEqual(['Open call']);
    }
    expect(titles((await olga.get('/api/calls')).body.calls).sort()).toEqual([
      'Open call',
      'Staff call',
    ]);
  });

  it('light the LIVE badge for the team alone while only the team call is live', async () => {
    const { olga, mia, guest, open } = await world();
    await olga.post(`/api/calls/${open.id}/end`);
    for (const agent of [mia, guest]) {
      expect((await agent.get('/api/calls/summary')).body.live).toBe(false);
    }
    expect((await olga.get('/api/calls/summary')).body.live).toBe(true);
  });

  it('keep its recording out of the archive, the recording page and its image', async () => {
    const { olga, mia, guest, team, rid } = await world();
    t.db
      .prepare(
        `UPDATE call_recordings SET preview_file = 'p.webp', preview_thumb = 't.webp',
           preview_mime = 'image/webp'`
      )
      .run();
    for (const agent of [mia, guest]) {
      expect((await agent.get('/api/calls/recordings')).body.recordings).toEqual([]);
      expect((await agent.get(`/api/calls/recordings/${rid}`)).status).toBe(404);
      expect((await agent.get(`/api/calls/recordings/${rid}/preview/full`)).status).toBe(404);
    }
    expect((await olga.get('/api/calls/recordings')).body.recordings).toHaveLength(1);
    expect((await olga.get(`/api/calls/recordings/${rid}`)).body.recording.callId).toBe(team.id);
    // The same rule in the data layer the share page and the image route use.
    expect(findListedRecording(t.db, rid, dir)).toBeNull();
    expect(findListedRecording(t.db, rid, dir, { team: true })).toMatchObject({ id: rid });
    expect(findPreview(t.db, rid)).toBeNull();
    expect(findPreview(t.db, rid, { team: true })).toMatchObject({ previewFile: 'p.webp' });
  });
});

describe('what the games read', () => {
  it('shows a shared team-only call to the team alone, and not from a shared cache', async () => {
    const { olga, mia, guest, team } = await world();
    for (const agent of [mia, guest]) {
      const read = await agent.get('/api/public/shared-call');
      expect(read.body).toEqual({ v: 1, call: null });
      expect(read.headers['cache-control']).toBe('private, max-age=5');
    }
    const seen = await olga.get('/api/public/shared-call');
    expect(seen.body).toEqual({ v: 1, call: { id: team.id, title: 'Staff call' } });
    expect(seen.headers['cache-control']).toBe('private, max-age=5');
  });
});

describe("the call's polls and chat", () => {
  it('hide its polls from members and guests, in every list and by id', async () => {
    const { olga, mia, guest, team, poll } = await world();
    for (const agent of [mia, guest]) {
      expect((await agent.get(`/api/polls?call=${team.id}`)).body.polls).toEqual([]);
      expect((await agent.get('/api/polls')).body.polls).toEqual([]);
      expect((await agent.get('/api/polls/summary')).body.newest).toBeNull();
      expect((await agent.get(`/api/polls/${poll.id}`)).status).toBe(404);
    }
    expect((await mia.post(`/api/polls/${poll.id}/vote`).send({ options: [1] })).status).toBe(404);
    expect((await olga.get(`/api/polls?call=${team.id}`)).body.polls).toHaveLength(1);
    expect((await olga.get(`/api/polls/${poll.id}`)).status).toBe(200);
  });

  it('closes its chat room to members and guests, for reading and writing', async () => {
    const { olga, mia, guest, team } = await world();
    const room = (await olga.get(`/api/calls/${team.id}`)).body.call.chatRoom;
    await olga.post(`/api/chat/rooms/${room}/messages`).send({ body: 'staff only' });
    for (const agent of [mia, guest]) {
      const read = await agent.get(`/api/chat/rooms/${room}/messages`);
      expect(read.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(read.body)).not.toContain('staff only');
      const wrote = await agent.post(`/api/chat/rooms/${room}/messages`).send({ body: 'hi' });
      expect(wrote.status).toBeGreaterThanOrEqual(400);
    }
    const team$ = await olga.get(`/api/chat/rooms/${room}/messages`);
    expect(team$.body.messages.map((m) => m.body)).toContain('staff only');
  });
});

describe('the recap and the push', () => {
  it("leave a team-only call and its recording out of the recap's sources", async () => {
    await world();
    expect(listCalls(t.db).live.map((c) => c.title)).toEqual(['Open call']);
    expect(listCalls(t.db, { team: true }).live).toHaveLength(2);
    expect(recentRecordings(t.db, Date.now())).toEqual([]);
    t.db.prepare('UPDATE calls SET team_only = 0').run();
    expect(recentRecordings(t.db, Date.now())).toHaveLength(1);
  });
});

describe('making a team-only call', () => {
  it('is for organisers and admins; the box is yes or no; a public call stays public', async () => {
    ({ t } = recordingApp());
    const olga = await organiser(t);
    const mia = (await registerUser(t, 'mia')).agent;
    expect((await mia.post('/api/calls').send({ title: 'x', teamOnly: true })).status).toBe(403);
    expect((await olga.post('/api/calls').send({ title: 'x', teamOnly: 'yes' })).status).toBe(400);
    const plain = (await olga.post('/api/calls').send({ title: 'Plain' })).body.call;
    expect(plain.teamOnly).toBe(false);
    const team = (await olga.post('/api/calls').send({ title: 'Staff', teamOnly: true })).body.call;
    expect(team.teamOnly).toBe(true);
    // A public call's chat room is open as ever; the team's is at the organisers' level.
    const level = (call) =>
      t.db
        .prepare('SELECT read_access AS r, write_access AS w FROM chat_rooms WHERE slug = ?')
        .get(callRoomSlug(call.id));
    expect(level(plain)).toEqual({ r: 'everyone', w: 'everyone' });
    expect(level(team)).toEqual({ r: 'organisers', w: 'organisers' });
  });
});

describe('Open to everyone', () => {
  it('is for organisers and admins, audited, and makes everything public for good', async () => {
    const { olga, mia, guest, team, rid, poll } = await world();
    expect((await mia.post(`/api/calls/${team.id}/open`)).status).toBe(403);
    expect((await guest.post(`/api/calls/${team.id}/open`)).status).toBe(401);
    const room = (await olga.get(`/api/calls/${team.id}`)).body.call.chatRoom;

    const opened = await olga.post(`/api/calls/${team.id}/open`);
    expect(opened.status).toBe(200);
    expect(opened.body.call.teamOnly).toBe(false);
    expect(auditActions(t)).toContain('call.open_to_everyone');

    for (const agent of [mia, guest]) {
      expect((await agent.get(`/api/calls/${team.id}`)).status).toBe(200);
      expect(titles((await agent.get('/api/calls')).body.calls)).toContain('Staff call');
      expect((await agent.get(`/api/calls/recordings/${rid}`)).status).toBe(200);
      expect((await agent.get(`/api/polls/${poll.id}`)).status).toBe(200);
      expect((await agent.get(`/api/chat/rooms/${room}/messages`)).status).toBe(200);
      const shared = await agent.get('/api/public/shared-call');
      expect(shared.body.call).toEqual({ id: team.id, title: 'Staff call' });
      expect(shared.headers['cache-control']).toBe('public, max-age=5');
    }
    expect((await mia.post(`/api/chat/rooms/${room}/messages`).send({ body: 'hi' })).status).toBe(
      201
    );

    // One way: it is public now, a second open is refused, and nothing makes it team-only again.
    const again = await olga.post(`/api/calls/${team.id}/open`);
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('not_team_only');
    expect(auditActions(t).filter((a) => a === 'call.open_to_everyone')).toHaveLength(1);
    const sent = await olga.put(`/api/calls/${team.id}/shared`).send({ shared: true });
    expect(sent.body.call.teamOnly).toBe(false);
  });
});

describe('an older database', () => {
  it('gets the column, with every call public', () => {
    const db = new Database(':memory:');
    db.exec('PRAGMA foreign_keys = OFF');
    db.exec(CALLS_SCHEMA.replace(/,\s*team_only[^\n]*/, ''));
    expect(
      db
        .prepare('PRAGMA table_info(calls)')
        .all()
        .map((c) => c.name)
    ).not.toContain('team_only');
    db.prepare(
      "INSERT INTO calls (title, created_at, room_name) VALUES ('Old', 'now', 'call-old')"
    ).run();
    migrateCalls(db);
    expect(db.prepare('SELECT team_only FROM calls').get()).toEqual({ team_only: 0 });
    db.close();
  });
});
