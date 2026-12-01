// ============================================================
// File:        voiceRecording.test.jsx
// Path:        client/src/chat/voiceRecording.test.jsx
// Project:     Seasonal Entertainment
// Description: Recording a voice message in a room (docs/CHAT.md, "Voice messages"), with a
//              stand-in for the microphone and MediaRecorder: members only, while the setting
//              is on and the browser can record; record, stop, play, send (as the message's
//              attachment, with the length), discard and cancel; a refused microphone says so; a
//              recording that reaches the longest length (a shortened setting) or the size
//              margin stops by itself, is kept whole and sends — never an error; the warnings
//              one minute before the end and at 90 % of the file limit are said; a failed send
//              keeps the recording with a Retry (an upload that arrived is not made twice); a
//              recording survives its panel going away, and leaving the page asks first.
// ============================================================

import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket } from '../test/fakeSocket.js';
import { installFakeRecorder, recorders } from '../test/fakeRecorder.js';
import { GUEST, mockApi, signedIn, withSettings } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';
import { forgetVoiceDrafts } from './voiceDraft.js';

const MIA = signedIn({ id: 1, username: 'mia', role: 'member' });
const STORED = { id: 31, kind: 'voice', name: 'Voice message', bytes: 4000, seconds: 3 };
const SENT = {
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
let mic;

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  mic = installFakeRecorder();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  forgetVoiceDrafts();
});

// A general room; `extra` adds or replaces answers (the upload and the send).
async function chat(session, extra = {}) {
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

const micButton = () => screen.findByRole('button', { name: 'Record a voice message' });
const panel = (name) => screen.getByRole('group', { name });
const sendCall = (calls) => calls.filter((c) => c.key === 'POST /chat/rooms/general/messages');

// Starts recording under a faked clock (only the interval and the date: the rest of the page
// keeps its real timers, so findBy still works once the clock is real again).
async function record() {
  const button = await micButton();
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  fireEvent.click(button);
  await act(async () => {});
  return recorders.at(-1);
}
const advance = (ms) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });
// A piece of the recording arrives from the recorder (outside React, so inside act).
const emit = (recorder, bytes) => act(() => recorder.emit(bytes));
// The clock is real again from here: what is left to see is in the DOM.
const afterRecording = () => vi.useRealTimers();

describe('who can record', () => {
  it('guests get no microphone', async () => {
    await chat(GUEST);
    await screen.findByLabelText('Message');
    expect(screen.queryByRole('button', { name: 'Record a voice message' })).toBeNull();
  });

  it('nobody while "Voice messages in rooms" is off', async () => {
    await chat(withSettings(MIA, { 'chat.voiceRooms': false }));
    await screen.findByRole('button', { name: 'Attach file' });
    expect(screen.queryByRole('button', { name: 'Record a voice message' })).toBeNull();
  });

  it('nobody in a browser that records neither WebM nor MP4', async () => {
    mic.types([]);
    await chat(MIA);
    await screen.findByRole('button', { name: 'Attach file' });
    expect(screen.queryByRole('button', { name: 'Record a voice message' })).toBeNull();
  });

  it('a refused microphone says why, and the button works again', async () => {
    await chat(MIA);
    mic.refuse('NotAllowedError');
    fireEvent.click(await micButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('The microphone is blocked');
    expect(recorders).toHaveLength(0);
    mic.refuse(null);
    fireEvent.click(screen.getByRole('button', { name: 'Record a voice message' }));
    expect(await screen.findByText('Recording')).toBeInTheDocument();
  });
});

describe('recording, playing, sending', () => {
  it('records at a speech bitrate in WebM, shows the timer, stops, plays, sends with the text', async () => {
    const calls = await chat(MIA, {
      'POST /chat/uploads?voice=1&seconds=3': { status: 201, body: { ok: true, upload: STORED } },
    });
    fireEvent.change(await screen.findByLabelText('Message'), { target: { value: 'hear this' } });
    const recorder = await record();
    expect(recorder.options).toEqual({
      mimeType: 'audio/webm;codecs=opus',
      audioBitsPerSecond: 32000,
    });
    await advance(3000);
    await emit(recorder, 12_000);
    const recording = panel('Recording a voice message');
    expect(within(recording).getByText('0:03')).toBeInTheDocument();
    expect(within(recording).getByText('(19:57 left)')).toBeInTheDocument();
    fireEvent.click(within(recording).getByRole('button', { name: 'Stop' }));
    afterRecording();
    expect(mic.stopTrack).toHaveBeenCalled(); // the microphone is let go
    const review = await screen.findByRole('group', { name: 'Voice message to send' });
    expect(within(review).getByRole('button', { name: 'Play voice message' })).toBeInTheDocument();
    expect(within(review).getByText('0:00 / 0:03')).toBeInTheDocument();
    fireEvent.click(within(review).getByRole('button', { name: 'Send voice message' }));
    await vi.waitFor(() => expect(sendCall(calls)).toHaveLength(1));
    const upload = calls.find((c) => c.key.startsWith('POST /chat/uploads'));
    expect(upload.body.type).toBe('audio/webm;codecs=opus');
    expect(sendCall(calls)[0].body).toEqual({
      body: 'hear this',
      attachment: { type: 'file', uploadId: 31 },
    });
    // Sent: the panel and the text are gone.
    await vi.waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Voice message to send' })).toBeNull()
    );
    expect(screen.getByLabelText('Message')).toHaveValue('');
  });

  it('prefers MP4 only where WebM is not recorded', async () => {
    mic.types(['audio/mp4']);
    await chat(MIA);
    const recorder = await record();
    expect(recorder.options.mimeType).toBe('audio/mp4');
  });

  it('Cancel drops it, Discard drops it; neither sends anything', async () => {
    const calls = await chat(MIA);
    const first = await record();
    afterRecording();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(first.state).toBe('inactive');
    await vi.waitFor(() => expect(screen.queryByText('Recording')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Record a voice message' }));
    await screen.findByText('Recording');
    await emit(recorders.at(-1), 3000);
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await vi.waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Voice message to send' })).toBeNull()
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:recording');
    expect(calls.some((c) => c.key.startsWith('POST'))).toBe(false);
  });

  it('a recording that holds nothing says so instead of sending silence', async () => {
    await chat(MIA);
    const recorder = await record();
    afterRecording();
    // The fake hands over a last piece of 50 bytes on stop; a recorder that hands over none:
    recorder.stop = () => {
      recorder.state = 'inactive';
      recorder.onstop();
    };
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was recorded.');
  });
});

describe('the limits are never an error', () => {
  const SIXTY = withSettings(MIA, { 'chat.voiceMaxMinutes': 1 });

  it('at the longest length it stops by itself, keeps the recording whole and sends it', async () => {
    const calls = await chat(SIXTY, {
      'POST /chat/uploads?voice=1&seconds=60': { status: 201, body: { ok: true, upload: STORED } },
    });
    const recorder = await record();
    await emit(recorder, 8000);
    await advance(60_000);
    afterRecording();
    expect(recorder.state).toBe('inactive');
    const review = await screen.findByRole('group', { name: 'Voice message to send' });
    expect(within(review).getByRole('status')).toHaveTextContent(
      'The longest length (1 minute) was reached. The recording is kept: play it, then send or discard it.'
    );
    expect(screen.queryByRole('alert')).toBeNull(); // not an error
    expect(within(review).getByText('0:00 / 1:00')).toBeInTheDocument();
    fireEvent.click(within(review).getByRole('button', { name: 'Send voice message' }));
    await vi.waitFor(() => expect(sendCall(calls)).toHaveLength(1));
    expect(calls.find((c) => c.key.startsWith('POST /chat/uploads')).body.size).toBe(8050);
  });

  it('one minute before the end it warns, visibly and to screen readers, and goes on', async () => {
    await chat(withSettings(MIA, { 'chat.voiceMaxMinutes': 2 }));
    const recorder = await record();
    await advance(59_000);
    expect(screen.queryByText(/One minute left/)).toBeNull();
    await advance(2000);
    const warning = screen.getByText(/One minute left: the recording stops at 2 minutes/);
    expect(warning.closest('[aria-live="polite"]')).not.toBeNull();
    expect(warning).toHaveAttribute('role', 'status');
    expect(recorder.state).toBe('recording');
    afterRecording();
  });

  it('just before the file limit it stops by itself and keeps the recording, ready to send', async () => {
    const calls = await chat(withSettings(MIA, { 'chat.uploadMaxMb': 1 }), {
      'POST /chat/uploads?voice=1&seconds=189': { status: 201, body: { ok: true, upload: STORED } },
    });
    const recorder = await record();
    // 5 KiB a second: the 90 % warning comes at the 185th piece, the stop at the 189th.
    for (let second = 1; second <= 185; second += 1) {
      await advance(1000);
      await emit(recorder, 5120);
    }
    expect(screen.getByText(/nearly as large as a file may be/)).toBeInTheDocument();
    expect(recorder.state).toBe('recording');
    for (let second = 186; second <= 189; second += 1) {
      await advance(1000);
      await emit(recorder, 5120);
    }
    expect(recorder.state).toBe('inactive');
    afterRecording();
    const review = await screen.findByRole('group', { name: 'Voice message to send' });
    expect(within(review).getByRole('status')).toHaveTextContent(
      'reached the largest size a file may have and stopped. It is kept'
    );
    fireEvent.click(within(review).getByRole('button', { name: 'Send voice message' }));
    await vi.waitFor(() => expect(sendCall(calls)).toHaveLength(1));
    const sent = calls.find((c) => c.key.startsWith('POST /chat/uploads')).body;
    expect(sent.size).toBeLessThan(1024 * 1024); // under the limit the server holds it to
  });
});

describe('a send that fails keeps the recording', () => {
  async function recorded(extra) {
    const calls = await chat(MIA, extra);
    const recorder = await record();
    await emit(recorder, 4000);
    await advance(3000);
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    afterRecording();
    return { calls, review: await screen.findByRole('group', { name: 'Voice message to send' }) };
  }

  it('an upload that fails (network, quota, server) stays; Retry uploads and sends it', async () => {
    let tries = 0;
    const { calls, review } = await recorded({
      'POST /chat/uploads?voice=1&seconds=3': () =>
        (tries += 1) === 1
          ? {
              status: 429,
              body: {
                ok: false,
                error: 'upload_quota',
                message: 'Upload limit reached: 50 MB per 24 hours.',
              },
            }
          : { status: 201, body: { ok: true, upload: STORED } },
    });
    fireEvent.click(within(review).getByRole('button', { name: 'Send voice message' }));
    expect(await within(review).findByRole('alert')).toHaveTextContent(
      'Upload limit reached: 50 MB per 24 hours. Your recording is kept: try again, or discard it.'
    );
    expect(sendCall(calls)).toHaveLength(0);
    expect(within(review).getByRole('button', { name: 'Play voice message' })).toBeInTheDocument();
    fireEvent.click(within(review).getByRole('button', { name: 'Retry' }));
    await vi.waitFor(() => expect(sendCall(calls)).toHaveLength(1));
    expect(tries).toBe(2);
  });

  it('a message that fails keeps the upload: Retry sends the message without uploading again', async () => {
    let sends = 0;
    const { calls, review } = await recorded({
      'POST /chat/uploads?voice=1&seconds=3': { status: 201, body: { ok: true, upload: STORED } },
      'POST /chat/rooms/general/messages': () =>
        (sends += 1) === 1
          ? { status: 500, body: { ok: false, error: 'server', message: 'Something went wrong.' } }
          : { status: 201, body: { ok: true, message: SENT } },
    });
    fireEvent.click(within(review).getByRole('button', { name: 'Send voice message' }));
    expect(await within(review).findByRole('alert')).toHaveTextContent('recording is kept');
    fireEvent.click(within(review).getByRole('button', { name: 'Retry' }));
    await vi.waitFor(() => expect(sends).toBe(2));
    await vi.waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Voice message to send' })).toBeNull()
    );
    expect(calls.filter((c) => c.key.startsWith('POST /chat/uploads'))).toHaveLength(1);
  });
});

describe('a recording is not lost by leaving', () => {
  it('closing the panel mid-recording stops it whole; coming back finds it to send', async () => {
    await chat(MIA);
    const recorder = await record();
    await emit(recorder, 6000);
    await advance(2000);
    afterRecording();
    // The drawer closes, the room changes: the panel goes away.
    cleanup();
    expect(recorder.state).toBe('inactive');
    await chat(MIA);
    expect(await screen.findByRole('group', { name: 'Voice message to send' })).toBeInTheDocument();
  });

  it('leaving the page asks first while a recording is there, and not when none is', async () => {
    await chat(MIA);
    const leaving = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leaving()).toBe(false);
    const recorder = await record();
    await emit(recorder, 1000);
    expect(leaving()).toBe(true); // while recording
    afterRecording();
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await screen.findByRole('button', { name: 'Discard' });
    expect(leaving()).toBe(true); // stopped, not sent
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    await vi.waitFor(() => expect(leaving()).toBe(false));
  });
});
