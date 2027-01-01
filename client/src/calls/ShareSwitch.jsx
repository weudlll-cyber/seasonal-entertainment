// ============================================================
// File:        ShareSwitch.jsx
// Path:        client/src/calls/ShareSwitch.jsx
// Project:     Seasonal Entertainment
// Description: The "Share with the games" switch of a planned or live call, for organisers and
//              admins (decided 2026-11-24 and 2026-11-25; docs/CALLS.md), on the call's card
//              (CallCard.jsx) and its page (pages/CallPage.jsx). It shows what the server has;
//              sharing while another call is shared asks whether to replace it.
// ============================================================

import { api } from '../api/http.js';
import { sendOrAskToReplace } from './shareWithGames.js';
import { ActionMessage, useAction, useConfirm } from '@seasonal/kit/react';

// call: { id, title, sharedWithGames }; onChanged(): after the server took a change.
export default function ShareSwitch({ call, onChanged }) {
  const { busy, error, run } = useAction();
  const confirm = useConfirm();

  const set = (shared) =>
    run(() =>
      sendOrAskToReplace(
        (replace) =>
          api(`/calls/${call.id}/shared`, {
            method: 'PUT',
            body: { shared, ...(replace && { replace }) },
          }),
        confirm.ask,
        onChanged
      )
    );

  return (
    <div>
      <label className="form-check">
        <input
          type="checkbox"
          checked={call.sharedWithGames}
          disabled={busy}
          aria-label={`Share ${call.title} with the games`}
          onChange={(event) => set(event.target.checked)}
        />
        <span>Share with the games</span>
      </label>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      {confirm.element}
    </div>
  );
}
