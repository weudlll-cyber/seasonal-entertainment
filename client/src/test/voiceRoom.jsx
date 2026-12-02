// ============================================================
// File:        voiceRoom.jsx
// Path:        client/src/test/voiceRoom.jsx
// Project:     Seasonal Entertainment
// Description: Helpers for the room voice message tests (voiceRecording.test.jsx,
//              voiceLimits.test.jsx): the fake microphone installed and removed around every test,
//              a general room a member can write in (the upload and the send answered), starting
//              a recording under a faked clock (only the interval and the date, so findBy still
//              works once the clock is real again), moving that clock, handing the recorder its
//              pieces, and the calls that sent the message.
// ============================================================

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { installFakeRecorder, recorders } from './fakeRecorder.js';
import { FakeSocket } from './fakeSocket.js';
import { mockApi, signedIn } from './mockApi.js';
import { renderApp } from './renderApp.jsx';

export const MIA = signedIn({ id: 1, username: 'mia', role: 'member' });
export const STORED = { id: 31, kind: 'voice', name: 'Voice message', bytes: 4000, seconds: 3 };
export const SENT = {
  id: 9,
  room: 'general',
  author: 'mia',
  isGuest: false,
  kind: 'text',
  body: '',
  media: null,
  file: { ...STORED, audioUrl: '/api/chat/files/31/audio' },
  preview: null,
  createdAt: '2026-12-02T10:00:00.000Z',
  hiddenAt: null,
};

// Call once in a test file with chat/voiceDraft.js's forgetVoiceDrafts (passed in: this folder
// stays outside the chat module): the fake microphone around every test. Returns an object whose
// `mic` is the current test's (refuse(name), types(list), stopTrack).
export function installFakeMicrophone(forgetVoiceDrafts) {
  const env = { mic: null };
  beforeEach(() => {
    FakeSocket.reset();
    vi.stubGlobal('WebSocket', FakeSocket);
    env.mic = installFakeRecorder();
  });
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    forgetVoiceDrafts();
  });
  return env;
}

// A general room; `extra` adds or replaces answers (the upload and the send).
export async function chat(session, extra = {}) {
  const calls = mockApi({
    ...session,
    'GET /chat/rooms': {
      body: {
        ok: true,
        rooms: [{ slug: 'general', name: 'General', canWrite: true }],
        me: { guestName: null, moderator: false },
      },
    },
    'GET /chat/rooms/general/messages': { body: { ok: true, messages: [] } },
    'POST /chat/rooms/general/messages': { status: 201, body: { ok: true, message: SENT } },
    ...extra,
  });
  await renderApp('/chat');
  return calls;
}

export const micButton = () => screen.findByRole('button', { name: 'Record a voice message' });
export const sendCall = (calls) =>
  calls.filter((c) => c.key === 'POST /chat/rooms/general/messages');

// Starts recording under a faked clock.
export async function record() {
  const button = await micButton();
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  fireEvent.click(button);
  await act(async () => {});
  return recorders.at(-1);
}
export const advance = (ms) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });
// A piece of the recording arrives from the recorder (outside React, so inside act).
export const emit = (recorder, bytes) => act(() => recorder.emit(bytes));
// The clock is real again from here: what is left to see is in the DOM.
export const afterRecording = () => vi.useRealTimers();
