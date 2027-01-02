// ============================================================
// File:        RecoveryOffer.jsx
// Path:        client/src/keys/RecoveryOffer.jsx
// Project:     Seasonal Entertainment
// Description: Offered once, right after a member's key pair was made (registration, first
//              login with keys, starting over): "Create recovery code" or "Skip". Skipping
//              stores nothing and is not asked again automatically; the account page can make
//              one later. A modal dialog: focus moves in, Escape counts as "Skip". For an account
//              without a password, whose key a recovery code alone protects, the code made just
//              now is shown here at once (keys.newCode), with no way to skip it.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { KitButton } from '../components/KitButtons.jsx';
import { useKeys } from './KeyContext.jsx';
import RecoveryCodeShown from './RecoveryCodeShown.jsx';
import { ActionButton, Panel } from '@seasonal/kit/react';
import './Keys.css';

export const SKIP_WARNING =
  'Without a recovery code, your private messages are lost if you forget your password.';

export default function RecoveryOffer() {
  const keys = useKeys();
  const [code, setCode] = useState(keys.newCode);
  const dialog = useRef(null);

  useEffect(() => dialog.current?.focus(), []);

  const create = async () => setCode(await keys.createRecoveryCode());

  return (
    <div className="modal-backdrop">
      <Panel
        ref={dialog}
        className="modal"
        look="solid"
        scroll={false}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        level={2}
        title="Protect your private messages"
        titleLook="plain"
        titleId="recovery-offer-title"
        onKeyDown={(event) => event.key === 'Escape' && !code && keys.dismissRecoveryOffer()}
      >
        {code ? (
          <RecoveryCodeShown code={code} onDone={keys.dismissRecoveryOffer} />
        ) : (
          <>
            <p>
              Your private messages are encrypted with a key that only your password opens. A
              recovery code opens it too, if you ever forget your password.
            </p>
            <div className="modal__actions">
              <ActionButton tone="primary" action={create}>
                Create recovery code
              </ActionButton>
              <KitButton onClick={keys.dismissRecoveryOffer}>Skip</KitButton>
            </div>
            <p className="form-field__hint">{SKIP_WARNING}</p>
          </>
        )}
      </Panel>
    </div>
  );
}
