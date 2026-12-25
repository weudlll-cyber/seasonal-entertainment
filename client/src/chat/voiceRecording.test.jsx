// ============================================================
// File:        voiceRecording.test.jsx
// Path:        client/src/chat/voiceRecording.test.jsx
// Project:     Seasonal Entertainment
// Description: Recording a voice message in a room (docs/CHAT.md, "Voice messages"), with a
//              stand-in for the microphone and MediaRecorder (client/src/test/voiceRoom.jsx):
//              members only, while the setting is on and the browser can record; record, stop,
//              play, send (as the message's attachment, with the length), discard and cancel; a
//              refused microphone says so. The limits, a failed send and leaving the page:
//              voiceLimits.test.jsx.
// ============================================================

import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { recorders } from '../test/fakeRecorder.js';
import { GUEST, withSettings } from '../test/mockApi.js';
import {
  MIA,
  STORED,
  advance,
  afterRecording,
  chat,
  emit,
  micButton,
  record,
  sendCall,
  installFakeMicrophone,
} from '../test/voiceRoom.jsx';
import { forgetVoiceDrafts } from './voiceDraft.js';

const env = installFakeMicrophone(forgetVoiceDrafts);
const panel = (name) => screen.getByRole('group', { name });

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
    env.mic.types([]);
    await chat(MIA);
    await screen.findByRole('button', { name: 'Attach file' });
    expect(screen.queryByRole('button', { name: 'Record a voice message' })).toBeNull();
  });

  it('a refused microphone says why, and the button works again', async () => {
    await chat(MIA);
    env.mic.refuse('NotAllowedError');
    fireEvent.click(await micButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('The microphone is blocked');
    expect(recorders).toHaveLength(0);
    env.mic.refuse(null);
    fireEvent.click(screen.getByRole('button', { name: 'Record a voice message' }));
    expect(await screen.findByText('Recording')).toBeInTheDocument();
  });

  it('a second click during the microphone prompt opens no second microphone', async () => {
    await chat(MIA);
    const button = await micButton();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(await screen.findByText('Recording')).toBeInTheDocument();
    expect(env.mic.getUserMedia).toHaveBeenCalledTimes(1);
    expect(recorders).toHaveLength(1);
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
    expect(env.mic.stopTrack).toHaveBeenCalled(); // the microphone is let go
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
    env.mic.types(['audio/mp4']);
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
