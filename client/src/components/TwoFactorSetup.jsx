// ============================================================
// File:        TwoFactorSetup.jsx
// Path:        client/src/components/TwoFactorSetup.jsx
// Project:     Seasonal Entertainment
// Description: Turning 2FA on: the current password starts it (the server asks for it, as
//              the auth key derived from it, session/credentials.js), then
//              show the QR code and secret, confirm with a first code, then show the recovery
//              codes once (they are stored hashed and never shown again). Each button is busy
//              ("Checking…", disabled) while its step runs.
// ============================================================

import { useState } from 'react';
import { api } from '../api/http.js';
import { keysForPassword } from '../session/credentials.js';
import { useSession } from '../session/SessionContext.jsx';
import { FormField } from './FormField.jsx';
import { ActionMessage, useAction } from '@seasonal/kit/react';

export default function TwoFactorSetup({ onEnabled }) {
  const { user } = useSession();
  const [setup, setSetup] = useState(null); // { secret, qrCode } once started
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const { busy, error, run } = useAction();

  // Runs one step with the button busy: a second press while it works starts nothing.
  function step(event, work) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      await work(form);
    });
  }

  const start = (event) =>
    step(event, async (form) => {
      const { authKey } = await keysForPassword(user.username, form.get('password'));
      setSetup(await api('/2fa/setup', { method: 'POST', body: { authKey } }));
    });

  const confirm = (event) =>
    step(event, async (form) => {
      const answer = await api('/2fa/enable', { method: 'POST', body: { code: form.get('code') } });
      setRecoveryCodes(answer.recoveryCodes);
    });

  if (recoveryCodes) {
    return (
      <div>
        <p>
          Two-factor authentication is on. Save these recovery codes somewhere safe. Each works once
          if you lose your phone. <strong>They will not be shown again.</strong>
        </p>
        <ul className="recovery-codes">
          {recoveryCodes.map((code) => (
            <li key={code}>
              <code>{code}</code>
            </li>
          ))}
        </ul>
        <button className="button" type="button" onClick={onEnabled}>
          I have saved the codes
        </button>
      </div>
    );
  }

  if (!setup) {
    return (
      <form className="form" onSubmit={start}>
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        {error && <ActionMessage tone="error">{error}</ActionMessage>}
        <button type="submit" className="sk-btn sk-btn--primary" disabled={busy} aria-busy={busy}>
          {busy ? 'Checking…' : 'Set up two-factor authentication'}
        </button>
      </form>
    );
  }

  return (
    <form className="form" onSubmit={confirm}>
      <p>Scan this code with an authenticator app, or enter the secret by hand.</p>
      <img className="qr-code" src={setup.qrCode} alt="QR code for your authenticator app" />
      <p>
        Secret: <code>{setup.secret}</code>
      </p>
      <FormField
        label="Code from the app"
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
      />
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      <button type="submit" className="sk-btn sk-btn--primary" disabled={busy} aria-busy={busy}>
        {busy ? 'Checking…' : 'Turn on'}
      </button>
    </form>
  );
}
