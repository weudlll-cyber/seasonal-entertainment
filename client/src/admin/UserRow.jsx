// ============================================================
// File:        UserRow.jsx
// Path:        client/src/admin/UserRow.jsx
// Project:     Seasonal Entertainment
// Description: One row of the admin users list. Each control calls its own admin route. One box
//              per embedded game says whether this account may host it (decided 2026-11-09) and
//              one whether it may test it (2026-12-03); an admin may do both for every game, so
//              theirs are ticked and fixed. A refusal (e.g. "the last admin cannot be removed")
//              is shown in the row. A password reset checks the shared password rules and the
//              repeated password (RepeatPasswordField.jsx) here and sends only a new salt and
//              auth key derived from the password (session/credentials.js). Deleting the account
//              asks for a confirmation first (docs/AUTH.md, "Deleting an account"); so do a
//              change of role, a lock or unlock and a change of a game right, whose controls are
//              off while the change runs.
// ============================================================

import { ActionMessage, useAction, useConfirm } from '@seasonal/kit/react';
import { useState } from 'react';
import { ROLES, validatePassword } from '@seasonal-entertainment/shared/accountRules.js';
import { api } from '../api/http.js';
import { KitButton, SubmitButton } from '../components/KitButtons.jsx';
import { RepeatPasswordField, useRepeatPassword } from '../components/RepeatPasswordField.jsx';
import { keysForNewPassword } from '../session/credentials.js';

// One cell of per-game grants, "May host" or "May test": one box per game, one game per line:
// the box and its name side by side (form-check, the site's checkbox with text), the whole line
// the 44px target. An admin may do both for every game, so theirs are ticked and fixed.
// route: the admin route of the grant; granted: the slugs an admin granted this account.
function GameBoxes({ what, route, granted, user, games, label, confirmed }) {
  return (
    <td className="admin-host-games">
      {games.map((game) => (
        <label key={game.slug} className="form-check">
          <input
            type="checkbox"
            aria-label={label(`May ${what} ${game.name}`)}
            checked={user.role === 'admin' || granted.includes(game.slug)}
            disabled={user.role === 'admin'}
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
  const confirm = useConfirm();
  const reset = useAction();
  const label = (what) => `${what} for ${user.username}`;
  const repeat = useRepeatPassword('newPassword');

  async function change(route, body, done = 'Saved.') {
    await api(`/admin/users/${user.id}/${route}`, { method: 'POST', body });
    setMessage(done);
    onChanged();
  }

  // A change of role, lock or rights: asks first (the control keeps its old value until the change worked).
  const confirmed = (route, body, question) =>
    confirm.ask({ question, confirmLabel: 'Yes, change it', action: () => change(route, body) });

  // The account's own name is typed first: everything of it goes at once.
  const deleteAccount = () =>
    confirm.ask({
      question:
        `Delete the account ${user.username}? Everything of it goes at once and cannot be restored: ` +
        'its chat messages and files, its private conversations (for the other members too), ' +
        'its keys, favourites and reports.',
      confirmLabel: 'Delete the account',
      danger: true,
      typed: user.username,
      action: async () => {
        await api(`/admin/users/${user.id}`, { method: 'DELETE' });
        onChanged();
      },
    });

  function resetPassword(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = form.get('newPassword');
    setMessage(null);
    void reset.run(async () => {
      const problem = validatePassword(newPassword);
      if (problem) return { ok: false, error: problem };
      if (!repeat.matches(form)) return undefined;
      const { salt, authKey } = await keysForNewPassword(newPassword);
      await change('password', { salt, authKey }, 'Password reset; their sessions ended.');
      setResetting(false);
      return undefined;
    });
  }

  return (
    <tr>
      <td>
        <strong>{user.username}</strong>
        <br />
        {user.email}
        {(reset.error || message) && (
          <>
            <br />
            <ActionMessage tone={reset.error ? 'error' : 'info'}>
              {reset.error || message}
            </ActionMessage>
          </>
        )}
        {confirm.element && <div className="admin-confirm">{confirm.element}</div>}
      </td>
      <td>
        <select
          aria-label={label('Role')}
          value={user.role}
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
        {...{ user, games, label, confirmed }}
      />
      <GameBoxes
        what="test"
        route="game-tester"
        granted={user.testGames}
        {...{ user, games, label, confirmed }}
      />
      <td>
        <label className="table-check">
          <input
            type="checkbox"
            aria-label={label('Locked')}
            checked={user.locked}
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
            <SubmitButton busy={reset.busy}>Set</SubmitButton>
          </form>
        ) : (
          // The same box as "Delete" and the open form: one line at the cell's top, so the
          // Password and Account columns' buttons sit at one height.
          <div className="admin-row-actions">
            <KitButton onClick={() => setResetting(true)}>Reset password</KitButton>
          </div>
        )}
      </td>
      <td>
        <div className="admin-row-actions">
          <KitButton tone="danger" aria-label={label('Delete account')} onClick={deleteAccount}>
            Delete
          </KitButton>
        </div>
      </td>
    </tr>
  );
}
