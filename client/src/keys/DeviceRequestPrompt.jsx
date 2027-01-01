// ============================================================
// File:        DeviceRequestPrompt.jsx
// Path:        client/src/keys/DeviceRequestPrompt.jsx
// Project:     Seasonal Entertainment
// Description: On a device where private messages are unlocked: a new device of the same
//              member asks for the key (docs/AUTH.md, "Unlock on another device"). The request
//              arrives as a personal event ("keyRequest", keys/handover.js on the server); the
//              dialog shows the code computed here from the new device's one-time key, which
//              must match the code on the new device. Confirm seals the private key to that
//              one-time key (crypto_box_seal) — the server cannot open it; Reject sends nothing.
//              It closes by itself when the request expires. Devices without the key ignore it.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/http.js';
import { usePersonalEvents } from '../chat/events.js';
import { KitButton } from '../components/KitButtons.jsx';
import { useKeys } from './KeyContext.jsx';
import './Keys.css';

import { loadCrypto } from '../api/loadCrypto.js';
import { ActionMessage, Panel, useAction } from '@seasonal/kit/react';

export default function DeviceRequestPrompt() {
  const keys = useKeys();
  const [request, setRequest] = useState(null); // { id, publicKey, expiresAt, code }
  const { busy, error, run } = useAction();
  const dialog = useRef(null);
  const unlocked = keys.status === 'unlocked';

  const onEvent = useCallback(
    async (event) => {
      if (event.type !== 'keyRequest' || !unlocked) return;
      const { handoverCode } = await loadCrypto();
      setRequest({ ...event, code: await handoverCode(event.publicKey) });
    },
    [unlocked]
  );
  usePersonalEvents(onEvent);

  // Gone with the request's 5 minutes.
  useEffect(() => {
    if (!request) return undefined;
    dialog.current?.focus();
    const timer = setTimeout(() => setRequest(null), Math.max(0, request.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [request]);

  if (!request || !unlocked) return null;

  const answer = (confirm) =>
    run(async () => {
      if (confirm) {
        const { sealForDevice } = await loadCrypto();
        const sealed = await sealForDevice(keys.privateKey, request.publicKey);
        await api(`/keys/handover/${request.id}/confirm`, { method: 'POST', body: { sealed } });
      } else {
        await api(`/keys/handover/${request.id}/reject`, { method: 'POST' });
      }
      setRequest(null);
    });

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
        title="A new device wants access"
        titleLook="plain"
        titleId="device-request-title"
        onKeyDown={(event) => event.key === 'Escape' && answer(false)}
      >
        <p>
          A new device wants access to your direct messages — code{' '}
          <strong className="device-code">{request.code}</strong>. Is this you?
        </p>
        <p className="form-field__hint">
          Confirm only if your new device shows the same code. Confirming gives it your key for
          private messages.
        </p>
        {error && <ActionMessage tone="error">{error}</ActionMessage>}
        <div className="modal__actions">
          <KitButton tone="primary" disabled={busy} aria-busy={busy} onClick={() => answer(true)}>
            Confirm
          </KitButton>
          <KitButton disabled={busy} onClick={() => answer(false)}>
            Reject
          </KitButton>
        </div>
      </Panel>
    </div>
  );
}
