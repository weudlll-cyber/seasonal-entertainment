// ============================================================
// File:        ChangePasswordForm.jsx
// Path:        client/src/components/ChangePasswordForm.jsx
// Project:     Seasonal Entertainment
// Description: Own password change (current + new, the new one typed twice:
//              RepeatPasswordField.jsx). Neither password leaves the browser: the
//              current one is proven by its auth key, the new one sent as a new salt and auth
//              key (session/credentials.js). The private key for private messages goes along,
//              sealed again for the new password (keys/), so the messages stay readable. The
//              server ends all other sessions.
// ============================================================

import { useState } from 'react';
import { PASSWORD_MIN, validatePassword } from '@seasonal-entertainment/shared/accountRules.js';
import { api } from '../api/http.js';
import { resealForNewPassword } from '../keys/keyActions.js';
import { keysForNewPassword, keysForPassword } from '../session/credentials.js';
import { useSession } from '../session/SessionContext.jsx';
import { FormField } from './FormField.jsx';
import { RepeatPasswordField, useRepeatPassword } from './RepeatPasswordField.jsx';
import { ActionMessage, useAction } from '@seasonal/kit/react';

export default function ChangePasswordForm() {
  const { user } = useSession();
  const { busy, error, run } = useAction();
  const [notice, setNotice] = useState(null);
  const repeat = useRepeatPassword('newPassword');

  function onSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const newPassword = form.get('newPassword');
    setNotice(null);
    void run(async () => {
      const problem = validatePassword(newPassword);
      if (problem) return { ok: false, error: problem };
      if (!repeat.matches(form)) return undefined;
      const current = await keysForPassword(user.username, form.get('currentPassword'));
      const next = await keysForNewPassword(newPassword);
      const body = {
        currentAuthKey: current.authKey,
        newSalt: next.salt,
        newAuthKey: next.authKey,
        sealedPrivateKey: await resealForNewPassword(current.wrapKey, next.wrapKey),
      };
      await api('/auth/password', { method: 'POST', body });
      formElement.reset();
      setNotice('Password changed. Other sessions have been logged out.');
      return undefined;
    });
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <FormField
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
      />
      <FormField
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint={`At least ${PASSWORD_MIN} characters.`}
      />
      <RepeatPasswordField {...repeat.fieldProps} />
      {error ? (
        <ActionMessage tone="error">{error}</ActionMessage>
      ) : (
        notice && <ActionMessage tone="done">{notice}</ActionMessage>
      )}
      <button type="submit" className="sk-btn sk-btn--primary" disabled={busy} aria-busy={busy}>
        {busy ? 'Checking…' : 'Change password'}
      </button>
    </form>
  );
}
