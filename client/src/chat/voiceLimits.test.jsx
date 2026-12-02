// ============================================================
// File:        voiceLimits.test.jsx
// Path:        client/src/chat/voiceLimits.test.jsx
// Project:     Seasonal Entertainment
// Description: The limits of a voice message recording and what keeps it (docs/CHAT.md, "Voice
//              messages"): a recording that reaches the longest length (a shortened setting) or
//              the size margin stops by itself, is kept whole and sends — never an error; the
//              warnings one minute before the end and at 90 % of the file limit are said; a failed
//              send keeps the recording with a Retry (an upload that arrived is not made twice); a
//              recording survives its panel going away, and leaving the page asks first.
// ============================================================

import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { withSettings } from '../test/mockApi.js';
import {
  MIA,
  SENT,
  STORED,
  advance,
  afterRecording,
  chat,
  emit,
  record,
  sendCall,
  installFakeMicrophone,
} from '../test/voiceRoom.jsx';
import { forgetVoiceDrafts } from './voiceDraft.js';

installFakeMicrophone(forgetVoiceDrafts);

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
