// ============================================================
// File:        PrivateMessagesSection.jsx
// Path:        client/src/keys/PrivateMessagesSection.jsx
// Project:     Seasonal Entertainment
// Description: The account page's "Private messages" section: whether they are unlocked on this
//              device (else the unlock panel), and the optional recovery code: "Create recovery
//              code" when there is none, "Create a new recovery code" (the old one stops
//              working) and "Remove recovery code" when there is one. All of these need the
//              key unlocked here (the code seals the private key, which only this browser has)
//              and the current password, which the server asks for (as its auth key), typed in
//              a form card like the page's other password fields. The heading is the account
//              page's (Disclosure.jsx).
// ============================================================

import { useState } from 'react';
import { FormField } from '../components/FormField.jsx';
import { keysForPassword } from '../session/credentials.js';
import { useSession } from '../session/SessionContext.jsx';
import { useKeys } from './KeyContext.jsx';
import RecoveryCodeShown from './RecoveryCodeShown.jsx';
import { SKIP_WARNING } from './RecoveryOffer.jsx';
import UnlockPanel from './UnlockPanel.jsx';
import { KitButton } from '../components/KitButtons.jsx';
import { ActionMessage, ConfirmButton, useAction } from '@seasonal/kit/react';
import './Keys.css';

export default function PrivateMessagesSection() {
  const keys = useKeys();
  const { user } = useSession();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState(null);
  const { busy, error, run } = useAction();
  const [notice, setNotice] = useState(null);

  // work(authKey): a change to the recovery code, proven with the password typed here.
  const prove = (work, done) => async () => {
    setNotice(null);
    if (!password) return { ok: false, error: 'Enter your password first.' };
    const { authKey } = await keysForPassword(user.username, password);
    await work(authKey);
    setPassword('');
    if (done) setNotice(done);
    return undefined;
  };

  let body;
  if (keys.status === 'loading') body = <p>Checking…</p>;
  else if (keys.status !== 'unlocked') body = <UnlockPanel />;
  else if (code) body = <RecoveryCodeShown code={code} onDone={() => setCode(null)} />;
  else {
    body = (
      <>
        <p>Your private messages are unlocked on this device.</p>
        <p>
          {keys.hasRecovery
            ? 'You have a recovery code. A new one replaces it: the old code stops working.'
            : SKIP_WARNING}
        </p>
        {/* A form card like the page's other password fields (styles/forms.css). */}
        <div className="form">
          <FormField
            label="Password for the recovery code"
            name="recoveryPassword"
            type="password"
            autoComplete="current-password"
            hint="Your account password: needed to create, replace or remove the code."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? (
            <ActionMessage tone="error">{error}</ActionMessage>
          ) : (
            notice && <ActionMessage tone="done">{notice}</ActionMessage>
          )}
          <div className="modal__actions">
            <KitButton
              tone="primary"
              disabled={busy}
              aria-busy={busy}
              onClick={() =>
                run(prove(async (authKey) => setCode(await keys.createRecoveryCode(authKey))))
              }
            >
              {keys.hasRecovery ? 'Create a new recovery code' : 'Create recovery code'}
            </KitButton>
            {keys.hasRecovery && (
              <ConfirmButton
                danger
                label="Remove recovery code"
                question="Remove the recovery code? Only your password opens your private messages then."
                confirmLabel="Remove"
                action={prove(keys.removeRecoveryCode, 'Recovery code removed.')}
              />
            )}
          </div>
        </div>
      </>
    );
  }

  return body;
}
