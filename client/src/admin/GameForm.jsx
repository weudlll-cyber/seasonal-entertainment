// ============================================================
// File:        GameForm.jsx
// Path:        client/src/admin/GameForm.jsx
// Project:     Seasonal Entertainment
// Description: Form for one game card: name, description, image, status, path, visibility,
//              and the optional sign-up status URL (https; where the game lists its open
//              sign-ups, docs/OPEN-ROUNDS.md; left empty, an embedded game's own path is read).
// ============================================================

import { useState } from 'react';
import {
  GAME_IMAGES,
  GAME_STATUSES,
  GAME_STATUS_LABELS,
  GAME_VISIBILITIES,
} from '@seasonal-entertainment/shared/gameRules.js';
import { FormField, SelectField } from '../components/FormField.jsx';
import { ActionMessage, useAction } from '@seasonal/kit/react';
import { KitButton, SubmitButton } from '../components/KitButtons.jsx';

export const NEW_GAME = {
  name: '',
  description: '',
  image: 'seasonal-tokens',
  status: 'coming_soon',
  path: '/games/',
  visibility: 'everyone',
  statusUrl: '',
};

function Choice({ label, value, options, onChange, labels = {} }) {
  const choices = options.map((option) => ({ value: option, label: labels[option] ?? option }));
  return <SelectField label={label} value={value} options={choices} onChange={onChange} />;
}

// onSave(game) makes the change and rejects when it is refused: the refusal shows under the form.
export default function GameForm({ initial, onSave, onCancel }) {
  const [game, setGame] = useState(initial);
  const { busy, error, run } = useAction();
  const set = (name) => (value) => setGame({ ...game, [name]: value });

  return (
    <form
      className="form"
      aria-label="Game"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => onSave(game));
      }}
    >
      <FormField
        label="Name"
        type="text"
        value={game.name}
        onChange={(e) => set('name')(e.target.value)}
        required
      />
      <FormField
        label="Description"
        type="text"
        value={game.description}
        onChange={(e) => set('description')(e.target.value)}
      />
      <Choice label="Image" value={game.image} options={GAME_IMAGES} onChange={set('image')} />
      <Choice
        label="Status"
        value={game.status}
        options={GAME_STATUSES}
        labels={GAME_STATUS_LABELS}
        onChange={set('status')}
      />
      <FormField
        label="Path"
        type="text"
        value={game.path}
        onChange={(e) => set('path')(e.target.value)}
        hint="Where the game lives, e.g. /games/race."
        required
      />
      <Choice
        label="Who sees it"
        value={game.visibility}
        options={GAME_VISIBILITIES}
        onChange={set('visibility')}
      />
      <FormField
        label="Sign-up status URL (optional)"
        type="url"
        value={game.statusUrl ?? ''}
        onChange={(e) => set('statusUrl')(e.target.value)}
        hint="Where the game lists its open sign-ups (https://…); the site shows them on the home page and the games page. Leave it empty for a game running inside this site: its /games/<name>/api/public/open-rounds is read by itself."
      />
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      <div className="admin-row-actions">
        <SubmitButton busy={busy}>Save game</SubmitButton>
        <KitButton onClick={onCancel}>Cancel</KitButton>
      </div>
    </form>
  );
}
