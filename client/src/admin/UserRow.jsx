// ============================================================
// File:        UserRow.jsx
// Path:        client/src/admin/UserRow.jsx
// Project:     Seasonal Entertainment
// Description: One row of the admin users list. Every control calls its own admin route; one
//              box per embedded game says whether this account may host it (decided 2026-11-09)
//              and one whether it may test it (2026-12-03; an admin may do both for every game,
//              so theirs are ticked and fixed);
//              a refusal (e.g. "the last admin cannot be removed") is shown in the row. A
//              password reset checks the shared password rules and the repeated password
//              (RepeatPasswordField.jsx) here and sends only a new salt and auth key derived from
//              the password (session/credentials.js). Deleting the
//              account asks for a confirmation first (docs/AUTH.md, "Deleting an account"); so
//              do a change of role, a lock or unlock and a change of a game right, whose
//              controls are off while the change runs.
// ============================================================

import { useState } from 'react';
import { ROLES, validatePassword } from '@seasonal-entertainment/shared/accountRules.js';
import { api } from '../api/http.js';
import { RepeatPasswordField, useRepeatPassword } from '../components/RepeatPasswordField.jsx';
import { keysForNewPassword } from '../session/credentials.js';

// One cell of per-game grants, "May host" or "May test": one box per game, one game per line:
// the box and its name side by side (form-check, the site's checkbox with text), the whole line
// the 44px target. An admin may do both for every game, so theirs are ticked and fixed.
// route: the admin route of the grant; granted: the slugs an admin granted this account.
function GameBoxes({ what, route, granted, user, games, label, confirmed, busy }) {
  return (
    <td className="admin-host-games">
      {games.map((game) => (
        <label key={game.slug} className="form-check">
          <input
            type="checkbox"
            aria-label={label(`May ${what} ${game.name}`)}
            checked={user.role === 'admin' || granted.includes(game.slug)}
            disabled={user.role === 'admin' || busy}
            onChange={(e) =>
              confirmed(
                route,
                { game: game.slug, value: e.target.checked },
                `${e.target.checked ? 'Allow' : 'Stop allowing'} ${user.username} to ${what} ${game.name}?`
              )
            }
          />
          <span>{game.name}</span>
        </label>
      ))}
    </td>
  );
}

// games: [{ slug, name }] of every embedded game (GET /api/admin/users).
export default function UserRow({ user, games, onChanged }) {
  const [message, setMessage] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const label = (what) => `${what} for ${user.username}`;
  const repeat = useRepeatPassword('newPassword');

  async function change(route, body, done = 'Saved.') {
    try {
      await api(`/admin/users/${user.id}/${route}`, { method: 'POST', body });
      setMessage(done);
      onChanged();
      return true;
    } catch (err) {
      setMessage(err.message);
      return false;
    }
  }

  // A change of role, lock or rights: asks first, and takes no second one while it runs.
  async function confirmed(route, body, question) {
    if (busy || !window.confirm(question)) return;
    setBusy(true);
    try {
      await change(route, body);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    const sure = window.confirm(
      `Delete the account ${user.username}? Everything of it goes at once and cannot be restored: ` +
        'its chat messages and files, its private conversations (for the other members too), ' +
        'its keys, favourites and reports.'
    );
    if (!sure) return;
    try {
      await api(`/admin/users/${user.id}`, { method: 'DELETE' });
      onChanged();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = form.get('newPassword');
    const problem = validatePassword(newPassword);
    if (problem) return setMessage(problem);
    setMessage(null);
    if (!repeat.matches(form)) return;
    const { salt, authKey } = await keysForNewPassword(newPassword);
    if (await change('password', { salt, authKey }, 'Password reset; their sessions ended.')) {
      setResetting(false);
    }
  }

  return (
    <tr>
      <td>
        <strong>{user.username}</strong>
        <br />
        {user.email}
        {message && (
          <>
            <br />
            <span role="status">{message}</span>
          </>
        )}
      </td>
      <td>
        <select
          aria-label={label('Role')}
          value={user.role}
          disabled={busy}
          onChange={(e) =>
            confirmed(
              'role',
              { role: e.target.value },
              e.target.value === 'admin'
                ? `Give ${user.username} admin rights?`
                : `Change the role of ${user.username} to ${e.target.value}?`
            )
          }
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
      </td>
      <GameBoxes
        what="host"
        route="game-host"
        granted={user.hostGames}
        {...{ user, games, label, confirmed, busy }}
      />
      <GameBoxes
        what="test"
        route="game-tester"
        granted={user.testGames}
        {...{ user, games, label, confirmed, busy }}
      />
      <td>
        <label className="table-check">
          <input
            type="checkbox"
            aria-label={label('Locked')}
            checked={user.locked}
            disabled={busy}
            onChange={(e) =>
              confirmed(
                'lock',
                { locked: e.target.checked },
                e.target.checked
                  ? `Lock ${user.username}? They are signed out and cannot sign in.`
                  : `Unlock ${user.username}? They have to sign in again.`
              )
            }
          />
        </label>
      </td>
      <td>
        {resetting ? (
          <form className="admin-row-actions" onSubmit={resetPassword}>
            <input
              name="newPassword"
              type="password"
              aria-label={label('New password')}
              autoComplete="new-password"
              required
            />
            <RepeatPasswordField {...repeat.fieldProps} ariaLabel={label('Repeat password')} />
            <button className="button" type="submit">
              Set
            </button>
          </form>
        ) : (
          // The same box as "Delete" and the open form: one 44px line at the cell's top, so
          // the Password and Account columns' links sit at one height.
          <div className="admin-row-actions">
            <button className="link-button" type="button" onClick={() => setResetting(true)}>
              Reset password
            </button>
          </div>
        )}
      </td>
      <td>
        {/* admin-row-actions: a full 44px target for the small text button. */}
        <div className="admin-row-actions">
          <button
            className="link-button"
            type="button"
            aria-label={label('Delete account')}
            onClick={deleteAccount}
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  );
}
