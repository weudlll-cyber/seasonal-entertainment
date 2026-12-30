// ============================================================
// File:        UnlockPanel.jsx
// Path:        client/src/keys/UnlockPanel.jsx
// Project:     Seasonal Entertainment
// Description: "Unlock private messages" on a device that has no unlocked key (new device,
//              after logout): the account password opens the sealed private key (keys are
//              derived with the account's salt from the pre-login step). When the password no
//              longer opens it (an admin reset it, or it was forgotten and reset): the recovery
//              code, if one exists, and always "Start over without my old messages". Besides
//              the password and the recovery code: "Confirm on another device" (DeviceUnlock).
//              An account without a password (made with Discord) gets PasswordlessKeys instead.
// ============================================================

import { useState } from 'react';
import { FormField } from '../components/FormField.jsx';
import { keysForPassword } from '../session/credentials.js';
import { useSession } from '../session/SessionContext.jsx';
import { useKeys } from './KeyContext.jsx';
import DeviceUnlock from './DeviceUnlock.jsx';
import PasswordlessKeys from './PasswordlessKeys.jsx';
import { ActionMessage, useAction } from '@seasonal/kit/react';

export default function UnlockPanel() {
  const { user } = useSession();
  return user.hasPassword ? <PasswordUnlock user={user} /> : <PasswordlessKeys />;
}

function PasswordUnlock({ user }) {
  const keys = useKeys();
  // The keys of the password typed last: recovery and start-over need them again.
  const [passwordKeys, setPasswordKeys] = useState(null);
  const [onOtherDevice, setOnOtherDevice] = useState(false);
  const { busy, error, run } = useAction();

  const unlock = (event) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    return run(async () => {
      const derived = await keysForPassword(user.username, password);
      setPasswordKeys(derived);
      const result = await keys.openWithPassword(derived);
      return result.status === 'broken'
        ? { ok: false, error: 'Your password does not open your private messages any more.' }
        : undefined;
    });
  };

  const recover = (event) => {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get('code');
    return run(async () =>
      (await keys.recover(code, passwordKeys))
        ? undefined
        : { ok: false, error: 'That recovery code is not right.' }
    );
  };

  const startOver = () => run(() => keys.startOver(passwordKeys));

  if (onOtherDevice) return <DeviceUnlock onCancel={() => setOnOtherDevice(false)} />;
  const otherDevice = (
    <button
      className="button button--secondary"
      type="button"
      onClick={() => setOnOtherDevice(true)}
    >
      Confirm on another device
    </button>
  );

  if (keys.status !== 'broken' || !passwordKeys) {
    return (
      <form className="form" onSubmit={unlock}>
        <p>Enter your password to unlock your private messages on this device.</p>
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        {error && <ActionMessage tone="error">{error}</ActionMessage>}
        <button type="submit" className="sk-btn sk-btn--primary" disabled={busy} aria-busy={busy}>
          {busy ? 'Checking…' : 'Unlock private messages'}
        </button>
        {otherDevice}
      </form>
    );
  }

  return (
    <div className="unlock-broken">
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      <div className="form">{otherDevice}</div>
      {keys.hasRecovery && (
        <form className="form" onSubmit={recover}>
          <p>Your recovery code opens your private messages again.</p>
          <FormField label="Recovery code" name="code" type="text" autoComplete="off" required />
          <button type="submit" className="sk-btn sk-btn--primary" disabled={busy} aria-busy={busy}>
            {busy ? 'Checking…' : 'Use recovery code'}
          </button>
        </form>
      )}
      <div className="form">
        <p>
          Or start over: you get a new key, your earlier private messages can no longer be read by
          you, and the people you write with see that your key changed.
        </p>
        <button
          className="button button--secondary"
          type="button"
          disabled={busy}
          onClick={startOver}
        >
          Start over without my old messages
        </button>
      </div>
    </div>
  );
}
