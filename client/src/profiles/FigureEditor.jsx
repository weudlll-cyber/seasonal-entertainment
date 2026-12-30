// ============================================================
// File:        FigureEditor.jsx
// Path:        client/src/profiles/FigureEditor.jsx
// Project:     Seasonal Entertainment
// Description: The account page's player figure (docs/AUTH.md, "Member profiles"; decided
//              2026-12-07): a live preview (full view) beside pickers in the kit's families
//              (figureParts.js): parts as radio buttons with a small drawn sample each, colours as
//              swatches named for screen readers. Shuffle draws a random figure (kept only on
//              Save), Cancel goes back to the saved one, Save stores it (PUT
//              /api/profile/figure) and updates the account card at once; Download saves the
//              preview as a PNG (figurePng.js). It starts from the session's figure: the saved
//              one, or the account's own random one. The kit draws every figure; nothing typed
//              ever goes into one.
// ============================================================

import { useState } from 'react';
import { parseFigure, randomFigure, figureCode } from '@seasonal/kit';
import { ActionMessage, Figure } from '@seasonal/kit/react';
import { api } from '../api/http.js';
import { useSession } from '../session/SessionContext.jsx';
import { FIGURE_GROUPS } from './figureParts.js';
import { downloadFigurePng } from './figurePng.js';
import './FigureEditor.css';

// The spec of the session's code; the account's random figure should it not read.
const specOf = (user) => parseFigure(user.figure) ?? randomFigure(String(user.id));

function PartPicker({ picker, spec, onPick }) {
  return (
    <fieldset className="figure-picker">
      <legend>{picker.label}</legend>
      <div
        className={`figure-picker__options${picker.colours ? ' figure-picker__options--colours' : ''}`}
      >
        {picker.options.map((option) => (
          <label
            key={option.id}
            className={picker.colours ? 'figure-swatch' : 'figure-option'}
            title={option.name}
          >
            <input
              type="radio"
              name={`figure-${picker.field}`}
              className="visually-hidden"
              checked={spec[picker.field] === option.id}
              onChange={() => onPick(picker.field, option.id)}
            />
            {picker.colours ? (
              <span className="figure-swatch__colour" style={{ background: option.hex }} />
            ) : (
              <Figure
                spec={{ ...spec, ...picker.sample, [picker.field]: option.id }}
                view={picker.view}
                size={picker.size}
                decorative
              />
            )}
            <span className="visually-hidden">{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function FigureEditor() {
  const { user, setUser } = useSession();
  const saved = specOf(user);
  const [spec, setSpec] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(/** @type {{ error?: string, notice?: string }} */ ({}));
  const changed = figureCode(spec) !== figureCode(saved);

  const pick = (field, id) => {
    setMessage({});
    setSpec((current) => ({ ...current, [field]: id }));
  };
  const shuffle = () => {
    setMessage({});
    setSpec(randomFigure(crypto.randomUUID()));
  };
  const cancel = () => {
    setMessage({});
    setSpec(saved);
  };

  async function save() {
    setBusy(true);
    setMessage({});
    try {
      const { figure } = await api('/profile/figure', {
        method: 'PUT',
        body: { figure: figureCode(spec) },
      });
      setUser({ ...user, figure });
      setMessage({ notice: 'Figure saved.' });
    } catch (err) {
      setMessage({ error: err.message });
    }
    setBusy(false);
  }

  const download = () => downloadFigurePng(spec).catch((err) => setMessage({ error: err.message }));

  return (
    <div className="figure-editor">
      <div className="figure-editor__preview">
        <Figure spec={spec} view="full" size={240} name="Your player figure, preview" />
        <div className="figure-editor__actions">
          <button className="button" type="button" disabled={busy || !changed} onClick={save}>
            Save figure
          </button>
          <button
            className="button button--secondary"
            type="button"
            disabled={busy || !changed}
            onClick={cancel}
          >
            Cancel
          </button>
          <button className="button button--secondary" type="button" onClick={shuffle}>
            Shuffle
          </button>
          <button className="button button--secondary" type="button" onClick={download}>
            Download as image
          </button>
        </div>
        {message.error ? (
          <ActionMessage tone="error">{message.error}</ActionMessage>
        ) : (
          message.notice && <ActionMessage tone="done">{message.notice}</ActionMessage>
        )}
      </div>
      <div className="figure-editor__groups">
        {FIGURE_GROUPS.map((group) => (
          <details key={group.title} className="figure-group">
            <summary>{group.title}</summary>
            {group.pickers.map((picker) => (
              <PartPicker key={picker.field} picker={picker} spec={spec} onPick={pick} />
            ))}
          </details>
        ))}
      </div>
    </div>
  );
}
