// ============================================================
// File:        voiceMeter.test.jsx
// Path:        client/src/chat/voiceMeter.test.jsx
// Project:     Seasonal Entertainment
// Description: The level bar and the silence hint of the recording panel, and the composer's two
//              short buttons (docs/CHAT.md, "Voice messages"): the bar shows while recording, is
//              hidden from screen readers and follows the sound; the hint comes after 3 seconds
//              of silence, once, in a live region, and goes with the first sound without
//              touching the recording; the audio context is closed on Stop, Cancel and when the
//              panel goes away; the emoji button is a smiley with its full name and tooltip, the
//              voice button says "Voice message" and is named "Record a voice message".
// ============================================================

import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFakeAudio, recorders } from '../test/fakeRecorder.js';
import { MIA, afterRecording, chat, installFakeMicrophone, record } from '../test/voiceRoom.jsx';
import { forgetVoiceDrafts } from './voiceDraft.js';

installFakeMicrophone(forgetVoiceDrafts);
afterEach(() => vi.unstubAllGlobals());

const recording = () => screen.getByRole('group', { name: 'Recording a voice message' });
const bar = () => recording().querySelector('.chat-voice-draft__level');
const HINT = 'No sound is coming in. Check your microphone.';

// One animation frame, with the page updated by it.
const frame = (audio, now) => act(() => audio.frame(now));

describe('the level bar', () => {
  it('shows while recording, hidden from screen readers, and follows the sound', async () => {
    const audio = installFakeAudio();
    await chat(MIA);
    await record();
    const meter = recording().querySelector('.chat-voice-draft__meter');
    expect(meter).toHaveAttribute('aria-hidden', 'true');
    audio.sound(0.2);
    await frame(audio, 100);
    const loud = parseInt(bar().style.width, 10);
    expect(loud).toBeGreaterThan(50);
    audio.sound(0);
    for (let at = 200; at < 800; at += 100) await frame(audio, at);
    expect(parseInt(bar().style.width, 10)).toBeLessThan(loud);
    // One microphone request only: the meter reads the recorder's own stream.
    expect(recorders).toHaveLength(1);
  });

  it('is not shown where the browser has no Web Audio, and the recording works', async () => {
    await chat(MIA);
    await record();
    expect(recording().querySelector('.chat-voice-draft__meter')).toBeNull();
    expect(screen.queryByText(HINT)).toBeNull();
  });
});

describe('the silence hint', () => {
  it('comes after 3 seconds of silence, in a live region, and goes with the first sound', async () => {
    const audio = installFakeAudio();
    await chat(MIA);
    const recorder = await record();
    audio.sound(0);
    await frame(audio, 0);
    await frame(audio, 2900);
    expect(screen.queryByText(HINT)).toBeNull();
    await frame(audio, 3100);
    const hint = screen.getByText(HINT);
    expect(hint.closest('[aria-live="polite"]')).not.toBeNull();
    // The recording is neither stopped nor changed by it.
    expect(recorder.state).toBe('recording');
    expect(within(recording()).getByRole('button', { name: 'Stop' })).toBeEnabled();

    audio.sound(0.2);
    await frame(audio, 3200);
    expect(screen.queryByText(HINT)).toBeNull();
  });
});

describe('the audio context is closed', () => {
  async function recordWithAudio() {
    const audio = installFakeAudio();
    await chat(MIA);
    await record();
    expect(audio.contexts).toHaveLength(1);
    expect(audio.contexts[0].closed).toBe(false);
    return audio;
  }

  it('on Stop', async () => {
    const audio = await recordWithAudio();
    fireEvent.click(within(recording()).getByRole('button', { name: 'Stop' }));
    afterRecording();
    expect(audio.contexts[0].closed).toBe(true);
    expect(audio.contexts[0].disconnected).toBe(true);
  });

  it('on Cancel', async () => {
    const audio = await recordWithAudio();
    fireEvent.click(within(recording()).getByRole('button', { name: 'Cancel' }));
    afterRecording();
    expect(audio.contexts[0].closed).toBe(true);
  });

  it('when the panel goes away mid-recording', async () => {
    const audio = await recordWithAudio();
    // The drawer closes: the panel unmounts and the recording is stopped whole.
    afterRecording();
    cleanup();
    expect(audio.contexts[0].closed).toBe(true);
  });
});

describe('the composer buttons', () => {
  it('the picker is a smiley with its full name and tooltip, and opens as before', async () => {
    await chat(MIA);
    const button = await screen.findByRole('button', { name: 'Emoji, stickers, GIFs' });
    expect(button).toHaveAttribute('aria-label', 'Emoji, stickers, GIFs');
    expect(button).toHaveAttribute('title', 'Emoji, stickers, GIFs');
    expect(button).toHaveClass('chat-button--icon-only');
    expect(button.querySelector('svg, .icon')).not.toBeNull();
    fireEvent.click(button);
    expect(await screen.findByRole('tablist', { name: 'Picker' })).toBeInTheDocument();
  });

  it('the voice button says "Voice message" and is named "Record a voice message"', async () => {
    await chat(MIA);
    const button = await screen.findByRole('button', { name: 'Record a voice message' });
    expect(button).toHaveTextContent('Voice message');
    expect(button).not.toHaveTextContent('Record');
    expect(button).toHaveAttribute('title', 'Record a voice message');
  });
});
