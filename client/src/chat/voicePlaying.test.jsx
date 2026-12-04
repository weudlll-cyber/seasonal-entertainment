// ============================================================
// File:        voicePlaying.test.jsx
// Path:        client/src/chat/voicePlaying.test.jsx
// Project:     Seasonal Entertainment
// Description: Playing voice messages in a room (docs/CHAT.md, "Voice messages"): the player in
//              the message (play / pause, position slider, "position / length" with the
//              recorder's length, 44 px controls by name and role), one message at a time,
//              skipping by the slider, a recording that will not play says so and offers the
//              download, guests hear them too, and the notice of a voice message on the home
//              page and in the low strip is "[voice message]". Recording is tested in
//              voiceRecording.test.jsx.
// ============================================================

import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { glimpseText } from '../pages/CommunityCard.jsx';
import { FakeSocket } from '../test/fakeSocket.js';
import { GUEST, mockApi } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';

const voice = (id, seconds) => ({
  id,
  kind: 'voice',
  name: 'Voice message',
  bytes: 4000,
  seconds,
  audioUrl: `/api/chat/files/${id}/audio`,
});
const message = (id, file) => ({
  id,
  room: 'general',
  author: 'mia',
  isGuest: false,
  kind: 'text',
  body: '',
  media: null,
  file,
  preview: null,
  createdAt: '2026-12-02T10:00:00.000Z',
  hiddenAt: null,
});

let play;
let pause;
beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  // jsdom does not play media: the calls are what is checked.
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { value: play, configurable: true });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', { value: pause, configurable: true });
});

async function room(messages) {
  mockApi({
    ...GUEST,
    'GET /chat/rooms': {
      body: {
        ok: true,
        rooms: [{ slug: 'general', name: 'General', canWrite: false }],
        me: { guestName: null, moderator: false },
      },
    },
    'GET /chat/rooms/general/messages': { body: { ok: true, messages } },
  });
  await renderApp('/chat');
  return screen.findAllByRole('group', { name: 'Voice message' });
}

describe('the player in a message', () => {
  it('shows play, the position and the recorder length; guests may play too', async () => {
    const [player] = await room([message(1, voice(31, 65))]);
    expect(player.querySelector('audio')).toHaveAttribute('src', '/api/chat/files/31/audio');
    expect(within(player).getByText('0:00 / 1:05')).toBeInTheDocument();
    const slider = within(player).getByRole('slider', { name: 'Position in the voice message' });
    expect(slider).toHaveAttribute('max', '65');
    expect(slider).toHaveAttribute('aria-valuetext', '0:00 of 1:05');
  });

  it('plays and pauses, follows the sound and skips by the slider', async () => {
    const [player] = await room([message(1, voice(31, 65))]);
    const audio = player.querySelector('audio');
    fireEvent.click(within(player).getByRole('button', { name: 'Play voice message' }));
    expect(play).toHaveBeenCalledTimes(1);
    fireEvent.play(audio);
    audio.currentTime = 12;
    fireEvent.timeUpdate(audio);
    expect(within(player).getByText('0:12 / 1:05')).toBeInTheDocument();
    fireEvent.change(within(player).getByRole('slider'), { target: { value: '40' } });
    expect(audio.currentTime).toBe(40);
    Object.defineProperty(audio, 'paused', { value: false, configurable: true }); // it plays now
    fireEvent.click(within(player).getByRole('button', { name: 'Pause voice message' }));
    expect(pause).toHaveBeenCalled();
    fireEvent.pause(audio);
    fireEvent.ended(audio);
    expect(within(player).getByRole('button', { name: 'Play voice message' })).toBeInTheDocument();
    expect(within(player).getByText('0:00 / 1:05')).toBeInTheDocument();
  });

  it('only one message plays at a time', async () => {
    const [first, second] = await room([message(1, voice(31, 5)), message(2, voice(32, 8))]);
    fireEvent.click(within(first).getByRole('button', { name: 'Play voice message' }));
    pause.mockClear();
    fireEvent.click(within(second).getByRole('button', { name: 'Play voice message' }));
    expect(pause).toHaveBeenCalledTimes(1); // the first, by the second one starting
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('a recording this browser cannot play says so and offers it as a download', async () => {
    const [player] = await room([message(1, voice(31, 5))]);
    fireEvent.error(player.querySelector('audio'));
    expect(await screen.findByText(/cannot be played here/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download it' })).toHaveAttribute(
      'href',
      '/api/chat/files/31/audio'
    );
  });

  it('a removed voice message says "File removed", like any file', async () => {
    mockApi({
      ...GUEST,
      'GET /chat/rooms': {
        body: {
          ok: true,
          rooms: [{ slug: 'general', name: 'General', canWrite: false }],
          me: { guestName: null, moderator: false },
        },
      },
      'GET /chat/rooms/general/messages': {
        body: { ok: true, messages: [message(1, { removed: true })] },
      },
    });
    await renderApp('/chat');
    expect(await screen.findByText('File removed')).toBeInTheDocument();
  });
});

describe('the notice of a voice message', () => {
  it('the home page box says [voice message], with or without text', () => {
    const base = { kind: 'text', body: '', file: { kind: 'voice' } };
    expect(glimpseText(base)).toBe('[voice message]');
    expect(glimpseText({ ...base, body: 'listen' })).toBe('listen [voice message]');
  });
});
