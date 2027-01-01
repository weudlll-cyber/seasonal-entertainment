// ============================================================
// File:        AdminGamesPage.jsx
// Path:        client/src/admin/AdminGamesPage.jsx
// Project:     Seasonal Entertainment
// Description: Admin games hub list: add, edit and delete game cards (delete asks once
//              more). Image, status and visibility come from fixed lists (shared/gameRules.js).
// ============================================================

import { useState } from 'react';
import { GAME_STATUS_LABELS } from '@seasonal-entertainment/shared/gameRules.js';
import { api } from '../api/http.js';
import GameForm, { NEW_GAME } from './GameForm.jsx';
import { useRunAndReload } from './useRunAndReload.js';
import { KitButton } from '../components/KitButtons.jsx';
import { ActionMessage, ConfirmButton } from '@seasonal/kit/react';

const payload = ({ id: _id, position: _position, ...fields }) => fields;

export default function AdminGamesPage() {
  const [editing, setEditing] = useState(null); // 'new', a game id, or null
  const { data, error, reload } = useRunAndReload(() => api('/admin/games'));
  const games = data?.games ?? [];

  async function save(game) {
    await (editing === 'new'
      ? api('/admin/games', { method: 'POST', body: payload(game) })
      : api(`/admin/games/${editing}`, { method: 'PUT', body: payload(game) }));
    setEditing(null);
    reload();
  }

  return (
    <>
      <h2>Games</h2>
      {editing === null ? (
        <>
          <p>
            <KitButton tone="primary" onClick={() => setEditing('new')}>
              Add game
            </KitButton>
          </p>
          {error && <ActionMessage tone="error">{error}</ActionMessage>}
        </>
      ) : (
        <GameForm
          key={editing}
          initial={editing === 'new' ? NEW_GAME : games.find((g) => g.id === editing)}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Game</th>
              <th>Status</th>
              <th>Who sees it</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {games.map((game) => (
              <tr key={game.id}>
                <td>
                  <strong>{game.name}</strong>
                  <br />
                  {game.path}
                </td>
                <td>{GAME_STATUS_LABELS[game.status]}</td>
                <td>{game.visibility}</td>
                <td>
                  <div className="admin-row-actions">
                    <KitButton onClick={() => setEditing(game.id)}>Edit</KitButton>
                    <ConfirmButton
                      label="Delete"
                      question={`Delete the game ${game.name}?`}
                      confirmLabel="Delete"
                      danger
                      action={() => api(`/admin/games/${game.id}`, { method: 'DELETE' })}
                      onDone={reload}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
