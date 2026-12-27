// ============================================================
// File:        TwoFactorDisable.jsx
// Path:        client/src/components/TwoFactorDisable.jsx
// Project:     Seasonal Entertainment
// Description: Turning 2FA off: needs the password (sent as its auth key,
//              session/credentials.js) and a current code. The button is busy ("Checking…",
//              disabled) while the key is derived and the request runs.
// ============================================================

import { useState } from 'react';
import { api } from '../api/http.js';
import { keysForPassword } from '../session/credentials.js';
import { useSession } from '../session/SessionContext.jsx';
import { BusyButton } from './BusyButton.jsx';
import { FormField, FormMessage } from './FormField.jsx';

export default function TwoFactorDisable({ onDisabled }) {
  const { user } = useSession();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setBusy(true);
    try {
      const { authKey } = await keysForPassword(user.username, form.get('password'));
      await api('/2fa/disable', { method: 'POST', body: { authKey, code: form.get('code') } });
      onDisabled();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <FormField
        label="Code from the app"
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
      />
      <FormMessage error={error} />
      <BusyButton busy={busy}>Turn off two-factor authentication</BusyButton>
    </form>
  );
}
