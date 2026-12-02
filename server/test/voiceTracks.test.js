// ============================================================
// File:        voiceTracks.test.js
// Path:        server/test/voiceTracks.test.js
// Project:     Seasonal Entertainment
// Description: Guards that a voice message is audio only (decided 2026-12-02): the track list of
//              a WebM or MP4 recording is read (media/trackCheck.js), a recording with an audio
//              track passes, one with any video track is refused with the words of every other
//              refused file; and an upload route takes only a Buffer as the file: no body at all
//              is a plain 400 before anything reads its length.
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { hasVideoTrack } from '../src/media/trackCheck.js';
import { chatApp } from './helpers/chat.js';
import { registerUser } from './helpers/testApp.js';

let t;
afterEach(() => t?.close());

// WebM: an element is its ID bytes, an 8-byte size (0x01 and seven bytes), its payload.
const el = (id, ...parts) => {
  const payload = Buffer.concat(parts);
  const size = Buffer.alloc(8);
  size.writeUIntBE(payload.length, 2, 6);
  size[0] = 0x01;
  return Buffer.concat([Buffer.from(id), size, payload]);
};
const entry = (trackType) => el([0xae], el([0x83], Buffer.from([trackType])));
const webm = (...trackTypes) =>
  Buffer.concat([
    el([0x1a, 0x45, 0xdf, 0xa3], Buffer.alloc(4)),
    el(
      [0x18, 0x53, 0x80, 0x67],
      el([0x16, 0x54, 0xae, 0x6b], ...trackTypes.map(entry)),
      el([0x1f, 0x43, 0xb6, 0x75], Buffer.alloc(300, 7))
    ),
  ]);

// MP4: a box is its 32-bit size, its type, its payload.
const box = (type, ...parts) => {
  const payload = Buffer.concat(parts);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(8 + payload.length);
  head.write(type, 4, 'latin1');
  return Buffer.concat([head, payload]);
};
const track = (handler) =>
  box('trak', box('mdia', box('hdlr', Buffer.alloc(8), Buffer.from(handler), Buffer.alloc(12))));
const mp4 = (...handlers) =>
  Buffer.concat([
    box('ftyp', Buffer.from('isom\0\0\0\0')),
    box('moov', ...handlers.map(track)),
    box('mdat', Buffer.alloc(300, 7)),
  ]);

const AUDIO = 2;
const VIDEO = 1;

describe('the track list of a recording', () => {
  it('a WebM with an audio track has no video, one with a video track has', () => {
    expect(hasVideoTrack(webm(AUDIO), 'webm')).toBe(false);
    expect(hasVideoTrack(webm(VIDEO), 'webm')).toBe(true);
    expect(hasVideoTrack(webm(AUDIO, VIDEO), 'webm')).toBe(true);
  });

  it('a WebM recorded live has a Segment of unknown size and is read the same', () => {
    const live = webm(VIDEO);
    // The Segment's size field (after its 4 ID bytes) set to "unknown": every size bit one.
    const at = live.indexOf(Buffer.from([0x18, 0x53, 0x80, 0x67])) + 4;
    Buffer.from([0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]).copy(live, at);
    expect(hasVideoTrack(live, 'webm')).toBe(true);
  });

  it('an MP4 with an audio track has no video, one with a video track has', () => {
    expect(hasVideoTrack(mp4('soun'), 'mp4')).toBe(false);
    expect(hasVideoTrack(mp4('vide'), 'mp4')).toBe(true);
    expect(hasVideoTrack(mp4('soun', 'vide'), 'mp4')).toBe(true);
  });

  it('a truncated or garbled index finds no video and never throws', () => {
    expect(hasVideoTrack(webm(VIDEO).subarray(0, 40), 'webm')).toBe(false);
    expect(hasVideoTrack(mp4('vide').subarray(0, 30), 'mp4')).toBe(false);
    expect(hasVideoTrack(Buffer.alloc(64, 0xff), 'webm')).toBe(false);
    expect(hasVideoTrack(Buffer.alloc(64, 0xff), 'mp4')).toBe(false);
  });
});

describe('the voice upload', () => {
  const send = (agent, query, body) =>
    agent
      .post('/api/chat/uploads')
      .query(query)
      .set('Content-Type', 'application/octet-stream')
      .send(body);

  it('takes an audio recording and refuses one with a video track, WebM and MP4', async () => {
    t = chatApp();
    const { agent } = await registerUser(t, 'mia');
    const voice = { voice: '1', seconds: 3 };
    for (const audio of [webm(AUDIO), mp4('soun')]) {
      expect((await send(agent, voice, audio)).status).toBe(201);
    }
    for (const video of [webm(VIDEO), webm(AUDIO, VIDEO), mp4('vide'), mp4('soun', 'vide')]) {
      const refused = await send(agent, voice, video);
      expect([refused.status, refused.body.error, refused.body.message]).toEqual([
        400,
        'invalid_file',
        'This is not a voice recording.',
      ]);
    }
  });

  it('an upload without any body is refused before its length is read', async () => {
    t = chatApp();
    const { agent } = await registerUser(t, 'mia');
    for (const query of [{ voice: '1', seconds: 3 }, { name: 'a.pdf' }]) {
      const refused = await agent.post('/api/chat/uploads').query(query);
      expect([refused.status, refused.body.error]).toEqual([400, 'invalid_file']);
    }
  });
});
