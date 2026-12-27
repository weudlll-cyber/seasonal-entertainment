// ============================================================
// File:        twoFactorBusy.test.jsx
// Path:        client/src/components/twoFactorBusy.test.jsx
// Project:     Seasonal Entertainment
// Description: Guards the two-factor buttons (TwoFactorSetup.jsx, TwoFactorDisable.jsx): while a
//              step runs (the password's key, then the request) its button reads "Checking…"
//              and is disabled, and pressing it again sends no second request, so no second
//              secret and QR code is made and no try at turning it off is wasted.
// ============================================================

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SessionProvider, useSession } from '../session/SessionContext.jsx';
import { PRELOGIN, mockApi, signedIn } from '../test/mockApi.js';
import TwoFactorDisable from './TwoFactorDisable.jsx';
import TwoFactorSetup from './TwoFactorSetup.jsx';

const anna = { username: 'anna', role: 'member', twoFactorEnabled: false };
const SECRET = { ok: true, secret: 'JBSWY3DPEHPK3PXP', qrCode: 'data:image/png;base64,AAAA' };

// An answer held back until release() is called.
function held(answer) {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  return { answer: () => gate.then(() => ({ body: answer })), release };
}

const count = (calls, key) => calls.filter((c) => c.key === key).length;

function Page({ children }) {
  const { user } = useSession();
  return user ? children : null;
}

function show(form, answers) {
  const calls = mockApi({ ...signedIn(anna), ...PRELOGIN, ...answers });
  render(
    <SessionProvider>
      <Page>{form}</Page>
    </SessionProvider>
  );
  return calls;
}

const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('the two-factor buttons', () => {
  it('turning off: busy while it works, a second press sends nothing', async () => {
    const turnOff = held({ ok: true });
    const calls = show(<TwoFactorDisable onDisabled={() => {}} />, {
      'POST /2fa/disable': turnOff.answer,
    });
    await screen.findByLabelText('Password');
    type('Password', 'correct-horse-1');
    type('Code from the app', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Turn off two-factor authentication' }));

    const busy = await screen.findByRole('button', { name: 'Checking…' });
    expect(busy).toBeDisabled();
    await vi.waitFor(() => expect(count(calls, 'POST /2fa/disable')).toBe(1));
    fireEvent.click(busy);
    turnOff.release();
    await screen.findByRole('button', { name: 'Turn off two-factor authentication' });
    expect(count(calls, 'POST /2fa/disable')).toBe(1);
  });

  it('turning on: the password step and the code step are each busy once', async () => {
    const start = held(SECRET);
    const confirm = held({ ok: true, recoveryCodes: ['aaaa-bbbb'] });
    const calls = show(<TwoFactorSetup onEnabled={() => {}} />, {
      'POST /2fa/setup': start.answer,
      'POST /2fa/enable': confirm.answer,
    });
    await screen.findByLabelText('Password');
    type('Password', 'correct-horse-1');
    fireEvent.click(screen.getByRole('button', { name: 'Set up two-factor authentication' }));
    const first = await screen.findByRole('button', { name: 'Checking…' });
    expect(first).toBeDisabled();
    await vi.waitFor(() => expect(count(calls, 'POST /2fa/setup')).toBe(1));
    fireEvent.click(first);
    start.release();

    await screen.findByLabelText('Code from the app');
    type('Code from the app', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    const second = await screen.findByRole('button', { name: 'Checking…' });
    expect(second).toBeDisabled();
    fireEvent.click(second);
    confirm.release();

    expect(await screen.findByText('aaaa-bbbb')).toBeInTheDocument();
    expect(count(calls, 'POST /2fa/setup')).toBe(1);
    expect(count(calls, 'POST /2fa/enable')).toBe(1);
  });
});
