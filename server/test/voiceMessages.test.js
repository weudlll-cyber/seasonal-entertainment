// ============================================================
// File:        voiceMessages.test.js
// Path:        server/test/voiceMessages.test.js
// Project:     Seasonal Entertainment
// Description: Guards voice messages (decided 2026-12-02; docs/CHAT.md, "Voice messages"): a
//              room takes a WebM or MP4 recording only as a voice message (?voice=1&seconds=N),
//              by its container, while its own switch is on and whether or not file uploads
//              are; the length may not pass the "Longest voice message" setting and the size not
//              the largest file; it plays from /audio (range requests too) for whoever may read
//              the room, a hidden one for moderators only; a member's report reaches the
//              moderators, who play it; a direct message's encrypted voice file follows its own
//              switch and the same length setting, and a report of it takes the existing
//              decrypted-copy path; a database from before voice messages is rebuilt, its
//              uploads kept.
// ============================================================

import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { encryptFile } from '@seasonal-entertainment/shared/crypto.js';
import { setSetting } from '../src/settings/store.js';
import { migrateUploads } from '../src/uploads/schema.js';
import { chatApp } from './helpers/chat.js';
import { sendDirect } from './helpers/direct.js';
import { memberWithKey } from './helpers/keys.js';
import { makeStaff, makeTestApp, registerUser } from './helpers/testApp.js';
import { PDF, sendFile, upload } from './helpers/uploads.js';

let t;
afterEach(() => t?.close());

// What the recorders write: a WebM begins with the EBML header, an MP4 with a "ftyp" box.
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2000, 5)]);
const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypiso5'),
  Buffer.alloc(2000),
]);

const voice = (agent, buffer, seconds = 5) =>
  agent
    .post('/api/chat/uploads')
    .query({ voice: '1', seconds })
    .set('Content-Type', 'application/octet-stream')
    .send(buffer);

async function start(overrides) {
  t = chatApp(overrides);
  const { agent: mia } = await registerUser(t, 'mia');
  const { agent: bob } = await registerUser(t, 'bob');
  const { agent: olga } = await makeStaff(t, 'olga', 'organiser');
  return { mia, bob, olga };
}

describe('voice messages in rooms', () => {
  it('a WebM and an MP4 recording are stored as they are and sent as a message', async () => {
    const { mia, bob } = await start();
    for (const [buffer, mime] of [
      [WEBM, 'audio/webm'],
      [MP4, 'audio/mp4'],
    ]) {
      const stored = await voice(mia, buffer, 7);
      expect(stored.status).toBe(201);
      expect(stored.body.upload).toMatchObject({
        kind: 'voice',
        name: 'Voice message',
        seconds: 7,
      });
      const sent = await sendFile(mia, stored.body.upload.id);
      expect(sent.body.message.file).toMatchObject({ kind: 'voice', seconds: 7 });
      const heard = await bob.get(sent.body.message.file.audioUrl);
      expect(heard.status).toBe(200);
      expect(heard.headers['content-type']).toMatch(new RegExp(`^${mime}`));
      expect(heard.headers['content-security-policy']).toContain('sandbox');
      // Playing can be skipped through: a range is answered with just that part.
      const part = await bob.get(sent.body.message.file.audioUrl).set('Range', 'bytes=0-9');
      expect([part.status, part.headers['content-range']]).toEqual([
        206,
        `bytes 0-9/${buffer.length}`,
      ]);
    }
  });

  it('only a recording, only as a voice message: nothing else passes either way', async () => {
    const { mia } = await start();
    const refused = async (res) => {
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('invalid_file');
    };
    await refused(await voice(mia, Buffer.from('MZ\x90\x00 a program')));
    await refused(await voice(mia, PDF));
    await refused(await voice(mia, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')));
    // A recording is not a file to attach, whatever its name says.
    await refused(await upload(mia, WEBM, 'sneaky.png'));
    await refused(await upload(mia, MP4, 'sneaky.pdf'));
  });

  it('its own switch: off refuses voice (403), and file uploads switch independently', async () => {
    const { mia } = await start();
    setSetting(t.db, 'chat.voiceRooms', false);
    const off = await voice(mia, WEBM);
    expect([off.status, off.body.error]).toEqual([403, 'voice_off']);
    expect((await upload(mia, PDF, 'a.pdf')).status).toBe(201); // files still on
    setSetting(t.db, 'chat.voiceRooms', true);
    setSetting(t.db, 'chat.uploads', false);
    expect((await voice(mia, WEBM)).status).toBe(201);
    expect((await upload(mia, PDF, 'a.pdf')).body.error).toBe('uploads_off');
  });

  it('the length is the setting: at it accepted, over it refused, none refused', async () => {
    const { mia } = await start();
    setSetting(t.db, 'chat.voiceMaxMinutes', 2);
    expect((await voice(mia, WEBM, 120)).status).toBe(201); // the recorder stops at 120
    expect((await voice(mia, WEBM, 122)).status).toBe(201); // its clock's slack
    const long = await voice(mia, WEBM, 125);
    expect([long.status, long.body.error]).toEqual([400, 'voice_too_long']);
    expect((await voice(mia, WEBM, 0)).status).toBe(400);
    expect((await voice(mia, WEBM, 'abc')).status).toBe(400);
  });

  it('the default is 20 minutes, and the largest file and the daily quota still apply', async () => {
    const { mia } = await start({
      uploads: {
        maxBytes: 3000,
        dailyBytes: 5000,
        thumbWidth: 480,
        pendingMinutes: 60,
        nameMax: 100,
      },
    });
    expect((await voice(mia, WEBM, 1200)).status).toBe(201);
    expect((await voice(mia, WEBM, 1203)).status).toBe(400);
    const big = Buffer.concat([WEBM, Buffer.alloc(1500)]);
    expect((await voice(mia, big)).status).toBe(413);
    expect((await voice(mia, WEBM)).status).toBe(201);
    const third = await voice(mia, WEBM);
    expect([third.status, third.body.error]).toEqual([429, 'upload_quota']);
  });

  it('guests may not record; a hidden message is heard by moderators only', async () => {
    const { mia, bob, olga } = await start();
    expect((await voice(t.client(), WEBM)).status).toBe(401);
    const { upload: stored } = (await voice(mia, WEBM)).body;
    const { message } = (await sendFile(mia, stored.id)).body;
    await olga.post(`/api/chat/messages/${message.id}/hide`);
    expect((await bob.get(message.file.audioUrl)).status).toBe(404);
    expect((await olga.get(message.file.audioUrl)).status).toBe(200);
  });

  it('a reported voice message is heard by the moderators; "Remove file" takes it away', async () => {
    const { mia, bob, olga } = await start();
    const { upload: stored } = (await voice(mia, WEBM)).body;
    const { message } = (await sendFile(mia, stored.id)).body;
    expect(
      (await bob.post(`/api/chat/messages/${message.id}/report`).send({ reason: 'x' })).status
    ).toBe(200);
    const { messages } = (await olga.get('/api/chat/reports')).body;
    expect(messages[0].file).toMatchObject({ kind: 'voice', audioUrl: message.file.audioUrl });
    expect((await olga.get(message.file.audioUrl)).status).toBe(200);
    expect((await olga.post(`/api/chat/messages/${message.id}/file/remove`)).status).toBe(200);
    expect((await olga.get(message.file.audioUrl)).status).toBe(404);
    const after = (await bob.get('/api/chat/rooms/general/messages')).body.messages[0];
    expect(after.file).toEqual({ removed: true });
  });
});

describe('a database from before voice messages', () => {
  it('is rebuilt once: its uploads kept, a voice upload possible afterwards', () => {
    const db = new Database(':memory:');
    db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY);
      CREATE TABLE chat_messages (id INTEGER PRIMARY KEY);
      CREATE TABLE chat_uploads (
      id INTEGER PRIMARY KEY, user_id INTEGER, message_id INTEGER UNIQUE, attached_at TEXT,
      kind TEXT NOT NULL CHECK (kind IN ('image', 'pdf')), name TEXT NOT NULL,
      mime TEXT NOT NULL, bytes INTEGER NOT NULL, file TEXT, thumb_file TEXT, width INTEGER,
      height INTEGER, created_at TEXT NOT NULL, removed_at TEXT, removed_by TEXT);
      CREATE INDEX chat_uploads_by_user ON chat_uploads (user_id, created_at);
      INSERT INTO chat_uploads (id, kind, name, mime, bytes, file, created_at)
        VALUES (4, 'pdf', 'a.pdf', 'application/pdf', 9, 'uploads/x.pdf', '2026-11-01');`);
    migrateUploads(db);
    migrateUploads(db); // a second start changes nothing
    expect(db.prepare('SELECT id, kind, name, duration_s FROM chat_uploads').all()).toEqual([
      { id: 4, kind: 'pdf', name: 'a.pdf', duration_s: null },
    ]);
    db.prepare(
      `INSERT INTO chat_uploads (kind, name, mime, bytes, duration_s, created_at)
       VALUES ('voice', 'Voice message', 'audio/webm', 5, 3, '2026-12-02')`
    ).run();
    expect(db.prepare('SELECT COUNT(*) AS n FROM chat_uploads').get().n).toBe(2);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE name = 'chat_uploads_by_user'").all()
    ).toHaveLength(1);
    db.close();
  });
});

describe('voice messages in direct messages', () => {
  const dmVoice = (from, to, bytes, seconds = 5) =>
    from.agent
      .post(`/api/chat/direct/${to.user.id}/files`)
      .query({ voice: '1', seconds })
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from(bytes));

  async function pair() {
    t = makeTestApp();
    return { anna: await memberWithKey(t, 'anna'), ben: await memberWithKey(t, 'ben') };
  }

  it('its own switch and the same length setting, whether or not files are on', async () => {
    const { anna, ben } = await pair();
    const { data } = await encryptFile(new Uint8Array(500));
    setSetting(t.db, 'chat.voiceDirect', false);
    const off = await dmVoice(anna, ben, data);
    expect([off.status, off.body.error]).toEqual([403, 'voice_off']);
    setSetting(t.db, 'chat.voiceDirect', true);
    setSetting(t.db, 'chat.directFiles', false);
    expect((await dmVoice(anna, ben, data, 1200)).status).toBe(201);
    const long = await dmVoice(anna, ben, data, 1203);
    expect([long.status, long.body.error]).toEqual([400, 'voice_too_long']);
    // A file that says nothing about voice still follows "Files in direct messages".
    const plain = await anna.agent
      .post(`/api/chat/direct/${ben.user.id}/files`)
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from(data));
    expect(plain.body.error).toBe('files_off');
  });

  it('a reported voice message is shared as a decrypted copy, like any file', async () => {
    const { anna, ben } = await pair();
    const recording = new Uint8Array(WEBM);
    const { key, data } = await encryptFile(recording);
    const fileId = (await dmVoice(anna, ben, data, 4)).body.file.id;
    const payload = {
      text: '',
      file: { id: fileId, key, name: 'Voice message', type: 'audio/webm', bytes: recording.length },
      voice: 4,
    };
    const messageId = (await sendDirect(anna, ben.user, payload, { fileId })).body.message.id;
    const report = await ben.agent.post(`/api/chat/direct/${anna.user.id}/report`).send({
      messageId,
      reason: 'unwanted voice message',
      shared: [{ id: messageId, text: '' }],
    });
    const { reportId } = report.body;
    const shared = await ben.agent
      .post(
        `/api/chat/direct/${anna.user.id}/reports/${reportId}/files/${messageId}?name=voice.webm`
      )
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from(recording));
    expect(shared.status).toBe(201);
    const { agent: mod } = await makeStaff(t, 'olga', 'organiser');
    const download = await mod.get(`/api/chat/direct-reports/${reportId}/files/${messageId}`);
    expect(download.status).toBe(200);
    expect(download.headers['content-disposition']).toContain('voice.webm');
  });
});
