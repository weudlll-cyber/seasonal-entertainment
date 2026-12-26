// ============================================================
// File:        openDirect.jsx
// Path:        client/src/test/openDirect.jsx
// Project:     Seasonal Entertainment
// Description: Test helper for the direct-message panel tests: the answer of GET
//              /chat/direct/<partner> (directPage), the panel inside the account context
//              (showPanel), and opening the conversation with a partner in it (openDirect).
// ============================================================

import { act, render } from '@testing-library/react';
import { DirectPanel } from '../chat/index.js';
import { showDirect } from '../chat/directView.js';
import { SessionProvider } from '../session/SessionContext.jsx';

export const ZOE = { id: 8, username: 'zoe' };

// A conversation page as the server sends it. keys: the public keys the messages name (by
// default only the partner's current one); more: whether older messages exist (left out when
// the test says nothing).
export const directPage = (
  partner,
  partnerKey,
  messages = [],
  { keys = { [partnerKey.keyId]: partnerKey.publicKey }, more, online = false } = {}
) => ({
  body: {
    ok: true,
    partner: { ...partner, online },
    partnerKey,
    keys,
    messages,
    ...(more === undefined ? {} : { more }),
  },
});

export const showPanel = (privateKey) =>
  render(
    <SessionProvider>
      <DirectPanel keyId={1} privateKey={privateKey} />
    </SessionProvider>
  );

// Opens the conversation with the partner (the view the chat drawer remembers), then the panel.
export function openDirect(partner, privateKey) {
  act(() => showDirect(partner));
  return showPanel(privateKey);
}
