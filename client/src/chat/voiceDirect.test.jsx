// ============================================================
// File:        voiceDirect.test.jsx
// Path:        client/src/chat/voiceDirect.test.jsx
// Project:     Seasonal Entertainment
// Description: Voice messages in direct messages with real cryptography (docs/CHAT.md, "Voice
//              messages"): a recording leaves the browser only encrypted, by the file path that
//              exists (its length in the upload's address for the server's limit, its length
//              again, and its name and type, only inside the encrypted message); "Voice messages
//              in direct messages" is its own switch, independent of the file button; where the
//              page only plays (the embedded chat) there is no microphone; the recipient plays
//              a recording by its decrypted bytes (a WebM or MP4 container), and a file that says
//              it is a voice message but is not one is only a download.
// ============================================================

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  decryptDirect,
  decryptFile,
  encryptFile,
  newKeyPair,
} from '@seasonal-entertainment/shared/crypto.js';
import { SessionProvider } from '../session/SessionContext.jsx';
import { storedDirect } from '../test/directFixtures.js';
import { FakeSocket } from '../test/fakeSocket.js';
import { installFakeRecorder, recorders } from '../test/fakeRecorder.js';
import { mockApi, signedIn, withSettings } from '../test/mockApi.js';
import { DirectPanel } from './index.js';
import { showDirect } from './directView.js';
import { forgetVoiceDrafts } from './voiceDraft.js';

const ZOE = { id: 8, username: 'zoe' };
const MIA = signedIn({ id: 1, username: 'mia', role: 'member' });
const WEBM = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]);
const HTML = Uint8Array.from(new TextEncoder().encode('<!doctype html><script>alert(1)</script>'));
let mia;
let zoe;

beforeEach(async () => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  installFakeRecorder();
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    value: vi.fn(() => Promise.resolve()),
    configurable: true,
  });
  act(() => showDirect(null));
  [mia, zoe] = [await newKeyPair(), await newKeyPair()];
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  forgetVoiceDrafts();
});

async function open({ messages = [], files = {}, extra = {}, voice = true } = {}) {
  const calls = mockApi({
    ...MIA,
    'GET /chat/direct/8': {
      body: {
        ok: true,
        partner: { ...ZOE, online: false },
        partnerKey: { keyId: 9, publicKey: zoe.publicKey },
        keys: { 9: zoe.publicKey },
        messages,
      },
    },
    'POST /chat/direct/8/read': { body: { ok: true } },
    ...Object.fromEntries(
      Object.entries(files).map(([id, bytes]) => [`GET /chat/direct/files/${id}`, { bytes }])
    ),
    ...extra,
  });
  act(() => showDirect(ZOE));
  render(
    <SessionProvider>
      <DirectPanel keyId={1} privateKey={mia.privateKey} voice={voice} />
    </SessionProvider>
  );
  const list = await screen.findByRole('list', { name: 'Private messages with zoe' });
  return { calls, list };
}

// A message from zoe carrying a file made of `bytes`, with the length it states.
async function received(bytes, seconds) {
  const { key, data } = await encryptFile(bytes);
  const file = {
    id: 5,
    key,
    name: 'Voice message.webm',
    type: 'audio/webm',
    bytes: bytes.length,
    seconds,
  };
  const message = await storedDirect(
    20,
    { id: 8, pair: zoe, keyId: 9 },
    { id: 1, publicKey: mia.publicKey, keyId: 1 },
    { text: '', file }
  );
  return { messages: [message], files: { 5: data } };
}

describe('recording and sending', () => {
  it('the recording leaves encrypted; its length and name only inside the message too', async () => {
    const { calls } = await open({
      extra: {
        'POST /chat/direct/8/files?voice=1&seconds=3': {
          status: 201,
          body: { ok: true, file: { id: 5 } },
        },
        'POST /chat/direct/8': { status: 201, body: { ok: true } },
      },
    });
    const button = await screen.findByRole('button', { name: 'Record a voice message' });
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    fireEvent.click(button);
    await act(async () => {});
    const recorder = recorders.at(-1);
    await act(() => recorder.emit(12_000));
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    vi.useRealTimers();
    fireEvent.click(await screen.findByRole('button', { name: 'Send voice message' }));
    await vi.waitFor(() => expect(calls.some((c) => c.key === 'POST /chat/direct/8')).toBe(true));
    // The server is told the length (to hold it to its setting), never the name or the type.
    const sentFile = calls.find((c) => c.key.startsWith('POST /chat/direct/8/files'));
    expect(sentFile.key).toBe('POST /chat/direct/8/files?voice=1&seconds=3');
    const { body } = calls.find((c) => c.key === 'POST /chat/direct/8');
    expect(JSON.stringify(body)).not.toContain('Voice message');
    const { file } = await decryptDirect(body, mia.publicKey, zoe.privateKey);
    expect(file).toMatchObject({ id: 5, name: 'Voice message.webm', seconds: 3 });
    expect(file.type).toMatch(/^audio\/webm/);
    const uploaded = new Uint8Array(await sentFile.body.arrayBuffer());
    expect((await decryptFile(uploaded, file.key)).length).toBe(12_050);
  });

  it('its own switch: off hides the microphone, file button stays; on without files shows it alone', async () => {
    await open({ extra: withSettings(MIA, { 'chat.voiceDirect': false }) });
    await screen.findByLabelText('File to attach');
    expect(screen.queryByRole('button', { name: 'Record a voice message' })).toBeNull();
    cleanup();
    await open({ extra: withSettings(MIA, { 'chat.directFiles': false }) });
    await screen.findByRole('button', { name: 'Record a voice message' });
    expect(screen.queryByLabelText('File to attach')).toBeNull();
  });

  it('where the page only plays (the embedded chat) there is no microphone', async () => {
    await open({ voice: false });
    await screen.findByLabelText('File to attach');
    expect(screen.queryByRole('button', { name: 'Record a voice message' })).toBeNull();
  });
});

describe('receiving', () => {
  it('a recording is decrypted and plays, by its bytes, in the player', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:decrypted');
    const { messages, files } = await received(WEBM, 7);
    const { list } = await open({ messages, files });
    const player = await within(list).findByRole('group', { name: 'Voice message' });
    expect(player.querySelector('audio')).toHaveAttribute('src', 'blob:decrypted');
    expect(within(player).getByText('0:00 / 0:07')).toBeInTheDocument();
    const [blob] = URL.createObjectURL.mock.calls.at(-1);
    expect(blob.type).toBe('audio/webm'); // from the bytes, not the stated type
  });

  it('a file that says it is a voice message but is not a recording is only a download', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:decrypted');
    const { messages, files } = await received(HTML, 7);
    const { list } = await open({ messages, files });
    expect(
      await within(list).findByRole('button', { name: 'Download Voice message.webm' })
    ).toBeInTheDocument();
    expect(within(list).queryByRole('group', { name: 'Voice message' })).toBeNull();
  });
});
