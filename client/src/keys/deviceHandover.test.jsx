// ============================================================
// File:        deviceHandover.test.jsx
// Path:        client/src/keys/deviceHandover.test.jsx
// Project:     Seasonal Entertainment
// Description: Unlocking a new device from an unlocked one, with real cryptography
//              (DeviceUnlock, DeviceRequestPrompt): the new device shows the code of its
//              one-time key and, once the other device confirmed, opens the sealed key and keeps
//              it on this device; reject, expiry and a key that is not the account's unlock
//              nothing. The unlocked device asks with the same code; Confirm sends the key only
//              sealed to the one-time key, Reject sends nothing; a locked device is not asked.
// ============================================================

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deriveAccountKeys,
  handoverCode,
  newKeyPair,
  openFromDevice,
  sealForDevice,
} from '@seasonal-entertainment/shared/crypto.js';
import RequireUser from '../session/RequireUser.jsx';
import { SessionProvider } from '../session/SessionContext.jsx';
import { FakeSocket } from '../test/fakeSocket.js';
import { browserKey, keyServer } from '../test/keyServer.js';
import { deviceEntry, resetDevice } from '../test/memoryDeviceKey.js';
import { PRELOGIN, PRELOGIN_SALT, mockApi, signedIn } from '../test/mockApi.js';
import DeviceRequestPrompt from './DeviceRequestPrompt.jsx';
import { KeyProvider } from './KeyContext.jsx';
import PrivateMessagesSection from './PrivateMessagesSection.jsx';

vi.mock('./deviceKey.js', () => import('../test/memoryDeviceKey.js'));

const anna = { id: 1, username: 'anna', email: 'anna@example.org', role: 'member' };
// Derived once, outside any test's clock: Argon2id takes seconds on a loaded machine, and the
// first call also loads libsodium.
const { wrapKey: WRAP_KEY } = await deriveAccountKeys('correct-horse-1', PRELOGIN_SALT);
// How often the new device asks for the answer (DeviceUnlock.jsx).
const POLL_MS = 2000;

beforeEach(() => {
  resetDevice();
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
});
afterEach(() => {
  vi.useRealTimers();
});

// The two parts of the app these tests are about, with the app's providers: the account page's
// private-messages section, and the request dialog Layout.jsx mounts for a signed-in member.
// Not the whole App: its first render took 8 of a test's 15 seconds in the full suite.
const renderKeys = () =>
  render(
    <MemoryRouter>
      <SessionProvider>
        <KeyProvider>
          <RequireUser>
            <PrivateMessagesSection />
            <DeviceRequestPrompt />
          </RequireUser>
        </KeyProvider>
      </SessionProvider>
    </MemoryRouter>
  );

// anna's key on the server; answer(sentPublicKey): what GET /keys/handover/h1 says, given the
// one-time public key the device sent.
async function newDevice(answer) {
  const { key, privateKey } = await browserKey(WRAP_KEY);
  const server = keyServer('unused', key);
  let sentPublicKey;
  const calls = mockApi({
    ...signedIn(anna),
    ...PRELOGIN,
    ...server.answers,
    'POST /keys/handover': (sent) => {
      sentPublicKey = sent.publicKey;
      return { status: 201, body: { ok: true, id: 'h1', expiresAt: Date.now() + 300_000 } };
    },
    'GET /keys/handover/h1': async () => answer(sentPublicKey, privateKey),
  });
  const { unmount } = renderKeys();
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm on another device' }));
  // The test moves the clock of the 2 s polls itself (answerPolls) instead of waiting it out.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.click(screen.getByRole('button', { name: 'Ask my other device' }));
  const code = await screen.findByText(/^\d{3} \d{3}$/);
  return { key, privateKey, calls, code, unmount, sentPublicKey: () => sentPublicKey };
}

// Time for the new device's next two polls (no case here needs more).
const answerPolls = () => act(() => vi.advanceTimersByTimeAsync(2 * POLL_MS));

describe('the new device', () => {
  it('shows the code of its one-time key; once confirmed, the key is open here', async () => {
    let tries = 0;
    const device = await newDevice(async (publicKey, privateKey) => {
      tries += 1;
      if (tries === 1) return { body: { ok: true, status: 'pending' } };
      return {
        body: { ok: true, status: 'confirmed', sealed: await sealForDevice(privateKey, publicKey) },
      };
    });
    expect(device.code).toHaveTextContent(await handoverCode(device.sentPublicKey()));
    await answerPolls();
    expect(await screen.findByText(/unlocked on this device/, {}, { timeout: 8000 })).toBeVisible();
    expect(deviceEntry()).toMatchObject({ userId: 1, keyId: device.key.keyId });
    expect(deviceEntry().privateKey).toEqual(device.privateKey);
  }, 15_000);

  it.each([
    ['rejected', { body: { ok: true, status: 'rejected' } }, 'Rejected on your other device.'],
    ['expired', { status: 404, body: { ok: false, message: 'gone' } }, 'The request expired.'],
  ])(
    '%s: nothing is unlocked',
    async (_what, reply, text) => {
      await newDevice(async () => reply);
      await answerPolls();
      expect(await screen.findByText(new RegExp(text), {}, { timeout: 8000 })).toBeVisible();
      expect(deviceEntry()).toBeNull();
    },
    15_000
  );

  it('leaving the screen stops the asking: no request goes out afterwards', async () => {
    const device = await newDevice(async () => ({ body: { ok: true, status: 'pending' } }));
    const asked = () => device.calls.filter((call) => call.key === 'GET /keys/handover/h1').length;
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS + 100));
    expect(asked()).toBe(1);
    device.unmount();
    await act(() => vi.advanceTimersByTimeAsync(3 * POLL_MS));
    expect(asked()).toBe(1);
  }, 15_000);

  it("a key that is not the account's is refused", async () => {
    const stranger = await newKeyPair();
    await newDevice(async (publicKey) => ({
      body: {
        ok: true,
        status: 'confirmed',
        sealed: await sealForDevice(stranger.privateKey, publicKey),
      },
    }));
    await answerPolls();
    expect(await screen.findByText(/did not fit/, {}, { timeout: 8000 })).toBeVisible();
    expect(deviceEntry()).toBeNull();
  }, 15_000);
});

describe('the unlocked device', () => {
  // anna with her key open on this device; returns the calls and the key.
  async function unlockedPage() {
    const { key, privateKey } = await browserKey(WRAP_KEY);
    resetDevice({ userId: 1, keyId: key.keyId, privateKey });
    const calls = mockApi({
      ...signedIn(anna),
      ...keyServer('unused', key).answers,
      'POST /keys/handover/h1/confirm': { body: { ok: true } },
      'POST /keys/handover/h1/reject': { body: { ok: true } },
    });
    renderKeys();
    await screen.findByText(/unlocked on this device/);
    await waitFor(() => expect(FakeSocket.all.length).toBeGreaterThan(0));
    return { calls, privateKey };
  }
  const ask = async (deviceKeys) =>
    act(() =>
      FakeSocket.all.at(-1).push({
        type: 'keyRequest',
        id: 'h1',
        publicKey: deviceKeys.publicKey,
        expiresAt: Date.now() + 300_000,
      })
    );

  // Under load the page may still be switching to its unlocked state when the first request
  // arrives: the same request again until it asks (a repeated request is the same request).
  // As long as the other waits here (8 s): waitFor's default second ran out under a full
  // verify's load (2026-11-03, "Unable to find role=dialog").
  const askUntilShown = (deviceKeys) =>
    vi.waitFor(
      async () => {
        await ask(deviceKeys);
        expect(screen.getByRole('dialog', { name: 'A new device wants access' })).toBeVisible();
      },
      { timeout: 8000, interval: 100 }
    );

  it('asks with the same code; Confirm sends the key sealed to the new device only', async () => {
    const { calls, privateKey } = await unlockedPage();
    const deviceKeys = await newKeyPair();
    await askUntilShown(deviceKeys);
    const dialog = screen.getByRole('dialog', { name: 'A new device wants access' });
    expect(dialog).toHaveTextContent(
      `A new device wants access to your direct messages — code ${await handoverCode(deviceKeys.publicKey)}. Is this you?`
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(calls.some((c) => c.key === 'POST /keys/handover/h1/confirm')).toBe(true)
    );
    const { sealed } = calls.find((c) => c.key === 'POST /keys/handover/h1/confirm').body;
    expect(JSON.stringify(calls.map((c) => c.body))).not.toContain(
      btoa(String.fromCharCode(...privateKey))
    );
    expect(await openFromDevice(sealed, deviceKeys)).toEqual(privateKey);
    // The dialog closes once the server has answered (the request above was only sent).
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'A new device wants access' })).toBeNull()
    );
  });

  it('a device where the key is locked is not asked', async () => {
    const { key } = await browserKey(WRAP_KEY);
    mockApi({
      ...signedIn(anna),
      ...keyServer('unused', key).answers,
    });
    renderKeys();
    await screen.findByRole('button', { name: 'Unlock private messages' });
    await waitFor(() => expect(FakeSocket.all.length).toBeGreaterThan(0));
    await ask(await newKeyPair());
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByRole('dialog', { name: 'A new device wants access' })).toBeNull();
  });

  it('Reject sends nothing of the key', async () => {
    const { calls } = await unlockedPage();
    await askUntilShown(await newKeyPair());
    const dialog = screen.getByRole('dialog', { name: 'A new device wants access' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() =>
      expect(calls.some((c) => c.key === 'POST /keys/handover/h1/reject')).toBe(true)
    );
    expect(calls.some((c) => c.key === 'POST /keys/handover/h1/confirm')).toBe(false);
  });
});
