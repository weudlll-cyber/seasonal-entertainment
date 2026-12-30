// ============================================================
// File:        StepRow.jsx
// Path:        client/src/admin/StepRow.jsx
// Project:     Seasonal Entertainment
// Description: One Discord step on Admin → Discord steps (AdminDiscordPage.jsx): its icon (or the
//              neutral placeholder), name and Discord role id (saved together), move up / down
//              in its ladder, upload or clear the icon (PNG, WebP or SVG; the server draws it into
//              a 64 x 64 WebP) or take it from a link to Discord's image servers
//              (StepIconLink.jsx), and remove it (the server refuses a step a room is open from, and
//              the row names those rooms).
// ============================================================

import { DISCORD_ID_PATTERN, STEP_NAME_MAX } from '@seasonal-entertainment/shared/adminLimits.js';
import { api, upload } from '../api/http.js';
import { StepIcon } from '../chat/index.js';
import StepIconLink from './StepIconLink.jsx';
import { ConfirmButton } from '@seasonal/kit/react';

// run(call): the page's runner (errors shown, list reloaded); reload(): the page's reload after a
// change the kit's ConfirmButton ran itself; move(step, by): -1 for the ↓ button
// (down the ladder), 1 for the ↑ button.
export default function StepRow({ step, first, last, run, reload, move }) {
  function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const roleId = String(data.get('roleId')).trim();
    run(() =>
      api(`/admin/discord/steps/${step.id}`, {
        method: 'PUT',
        body: { name: data.get('name'), roleId: roleId || null },
      })
    );
  }

  function iconChosen(event) {
    const file = event.currentTarget.files[0];
    if (file) run(() => upload(`/admin/discord/steps/${step.id}/icon`, file, {}));
  }

  return (
    <li className="step-row">
      <StepIcon step={step} />
      <form className="step-row__fields" onSubmit={save}>
        <input
          name="name"
          aria-label={`Name of ${step.name}`}
          defaultValue={step.name}
          maxLength={STEP_NAME_MAX}
          required
        />
        <input
          name="roleId"
          aria-label={`Discord role id of ${step.name}`}
          defaultValue={step.roleId ?? ''}
          placeholder="Discord role id"
          inputMode="numeric"
          pattern={DISCORD_ID_PATTERN}
        />
        <button className="button button--secondary" type="submit">
          Save
        </button>
      </form>
      <div className="step-row__actions">
        <button
          className="button button--secondary"
          type="button"
          disabled={first}
          aria-label={`Move ${step.name} down the ladder`}
          title={`Move ${step.name} down the ladder`}
          onClick={() => move(step, -1)}
        >
          ↓
        </button>
        <button
          className="button button--secondary"
          type="button"
          disabled={last}
          aria-label={`Move ${step.name} up the ladder`}
          title={`Move ${step.name} up the ladder`}
          onClick={() => move(step, 1)}
        >
          ↑
        </button>
        <label className="button button--secondary">
          Icon…
          <input
            type="file"
            accept="image/png,image/webp,image/svg+xml"
            aria-label={`Icon of ${step.name}`}
            onChange={iconChosen}
          />
        </label>
        {step.icon && (
          <button
            className="button button--secondary"
            type="button"
            onClick={() =>
              run(() => api(`/admin/discord/steps/${step.id}/icon`, { method: 'DELETE' }))
            }
          >
            Clear icon
          </button>
        )}
        {step.rooms.length === 0 && (
          <ConfirmButton
            label="Remove"
            question={`Remove the step "${step.name}"?`}
            confirmLabel="Remove"
            danger
            action={() => api(`/admin/discord/steps/${step.id}`, { method: 'DELETE' })}
            onDone={reload}
          />
        )}
      </div>
      <StepIconLink step={step} run={run} />
      {step.rooms.length > 0 && (
        <p className="form-field__hint">Rooms open from this step on: {step.rooms.join(', ')}</p>
      )}
    </li>
  );
}
