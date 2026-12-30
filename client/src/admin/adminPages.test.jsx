// ============================================================
// File:        adminPages.test.jsx
// Path:        client/src/admin/adminPages.test.jsx
// Project:     Seasonal Entertainment
// Description: Guards the admin area screens: who can open them, the users list and its
//              controls (one hosting and one testing box per embedded game, named as the game; a refusal shown in
//              the row, and a password reset that checks
//              the password rules and sends only a new salt and auth key, and a deletion only
//              after the admin confirms it), and the audit log.
// ============================================================

import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { deriveAccountKeys } from '@seasonal-entertainment/shared/crypto.js';
import { formatWhen } from '../app/dates.js';
import { PASSWORDS_DIFFER } from '../components/RepeatPasswordField.jsx';
import { GUEST, mockApi, signedIn } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';

const admin = { id: 1, username: 'ada', role: 'admin', twoFactorEnabled: true };
const bert = {
  id: 2,
  username: 'bert',
  email: 'bert@example.org',
  role: 'member',
  hostGames: ['mini-games'],
  testGames: ['race'],
  locked: false,
};
// The embedded games, as GET /api/admin/users lists them.
const GAMES = [
  { slug: 'bingo', name: 'Seasonal Bingo Royale' },
  { slug: 'mini-games', name: 'Seasonal Mini Games' },
  { slug: 'race', name: 'Seasonal Race' },
  { slug: 'cases', name: 'Seasonal Cases' },
];

describe('access to /admin', () => {
  it('a member sees "Not allowed" and no Admin link', async () => {
    mockApi(signedIn({ id: 3, username: 'mia', role: 'member' }));
    renderApp('/admin/users');
    expect(await screen.findByRole('heading', { name: 'Not allowed' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });

  it('a guest is sent to the login page', async () => {
    mockApi(GUEST);
    renderApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Login' })).toBeInTheDocument();
  });
});

describe('users page', () => {
  // A change of role, lock or rights asks first, in the page (the confirm tests below): these say yes.
  const yes = () => fireEvent.click(screen.getByRole('button', { name: 'Yes, change it' }));
  const answers = (overrides = {}) => ({
    ...signedIn(admin),
    'GET /admin/users?q=': { body: { ok: true, games: GAMES, users: [bert] } },
    ...overrides,
  });

  it('one hosting box per game, named as the game; a change goes to that game', async () => {
    const calls = mockApi(answers({ 'POST /admin/users/2/game-host': { body: { ok: true } } }));
    renderApp('/admin/users');
    const bingo = await screen.findByLabelText('May host Seasonal Bingo Royale for bert');
    const mini = screen.getByLabelText('May host Seasonal Mini Games for bert');
    const race = screen.getByLabelText('May host Seasonal Race for bert');
    const cases = screen.getByLabelText('May host Seasonal Cases for bert');
    expect([bingo.checked, mini.checked, race.checked, cases.checked]).toEqual([
      false,
      true,
      false,
      false,
    ]);
    // The game's name beside both of its boxes: "May host" and "May test".
    expect(screen.getAllByText('Seasonal Bingo Royale')).toHaveLength(2);
    fireEvent.click(bingo);
    yes();
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /admin/users/2/game-host').body).toEqual({
      game: 'bingo',
      value: true,
    });
  });

  it('one testing box per game next to hosting: its own route, an admin ticked and fixed', async () => {
    const calls = mockApi(answers({ 'POST /admin/users/2/game-tester': { body: { ok: true } } }));
    renderApp('/admin/users');
    expect(await screen.findByRole('columnheader', { name: 'May test' })).toBeInTheDocument();
    const boxes = ['Bingo Royale', 'Mini Games', 'Race', 'Cases'].map((name) =>
      screen.getByLabelText(`May test Seasonal ${name} for bert`)
    );
    expect(boxes.map((box) => box.checked)).toEqual([false, false, true, false]);
    fireEvent.click(boxes[1]);
    yes();
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /admin/users/2/game-tester').body).toEqual({
      game: 'mini-games',
      value: true,
    });
  });

  it('an admin row has every box of both kinds ticked and fixed', async () => {
    mockApi(
      answers({
        'GET /admin/users?q=': {
          body: {
            ok: true,
            games: GAMES,
            users: [
              { ...bert, id: 3, username: 'cora', role: 'admin', hostGames: [], testGames: [] },
            ],
          },
        },
      })
    );
    renderApp('/admin/users');
    for (const what of ['host', 'test']) {
      const box = await screen.findByLabelText(`May ${what} Seasonal Race for cora`);
      expect([box.checked, box.disabled]).toEqual([true, true]);
    }
  });

  it('lists users and changes a role', async () => {
    const calls = mockApi(answers({ 'POST /admin/users/2/role': { body: { ok: true } } }));
    renderApp('/admin');
    expect(await screen.findByRole('link', { name: 'Admin' })).toBeInTheDocument();
    const role = await screen.findByLabelText('Role for bert');
    fireEvent.change(role, { target: { value: 'organiser' } });
    yes();
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.key === 'POST /admin/users/2/role').body).toEqual({
      role: 'organiser',
    });
  });

  describe('confirm steps', () => {
    const sent = (calls, key) => calls.filter((c) => c.key === key);

    it('a role change names the person; admin rights are asked for in plain words', async () => {
      const calls = mockApi(answers({ 'POST /admin/users/2/role': { body: { ok: true } } }));
      renderApp('/admin/users');
      const role = await screen.findByLabelText('Role for bert');
      fireEvent.change(role, { target: { value: 'admin' } });
      expect(screen.getByRole('group', { name: 'Give bert admin rights?' })).toBeInTheDocument();
      fireEvent.change(role, { target: { value: 'organiser' } });
      expect(
        screen.getByRole('group', { name: 'Change the role of bert to organiser?' })
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
      expect(screen.queryByRole('group')).toBeNull();
      expect(sent(calls, 'POST /admin/users/2/role')).toEqual([]);
      expect(role).toHaveValue('member');
    });

    it('a lock and an unlock ask first; nothing is sent when the admin says no', async () => {
      const calls = mockApi(answers({ 'POST /admin/users/2/lock': { body: { ok: true } } }));
      renderApp('/admin/users');
      const box = await screen.findByLabelText('Locked for bert');
      fireEvent.click(box);
      expect(screen.getByRole('group', { name: /^Lock bert\?/ })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
      expect(sent(calls, 'POST /admin/users/2/lock')).toEqual([]);
      expect(box).not.toBeChecked();
      fireEvent.click(box);
      yes();
      expect(await screen.findByText('Saved.')).toBeInTheDocument();
      expect(sent(calls, 'POST /admin/users/2/lock')[0].body).toEqual({ locked: true });
    });

    it('a change of a game right asks first and names the game', async () => {
      const calls = mockApi(answers({ 'POST /admin/users/2/game-host': { body: { ok: true } } }));
      renderApp('/admin/users');
      fireEvent.click(await screen.findByLabelText('May host Seasonal Bingo Royale for bert'));
      expect(
        screen.getByRole('group', { name: 'Allow bert to host Seasonal Bingo Royale?' })
      ).toBeInTheDocument();
      fireEvent.click(screen.getByLabelText('May host Seasonal Mini Games for bert'));
      expect(
        screen.getByRole('group', { name: 'Stop allowing bert to host Seasonal Mini Games?' })
      ).toBeInTheDocument();
      expect(sent(calls, 'POST /admin/users/2/game-host')).toEqual([]);
    });

    it('while a change runs its buttons are off and a second click sends nothing', async () => {
      let release;
      const calls = mockApi(
        answers({
          'POST /admin/users/2/role': () =>
            new Promise((resolve) => {
              release = () => resolve({ body: { ok: true } });
            }),
        })
      );
      renderApp('/admin/users');
      const role = await screen.findByLabelText('Role for bert');
      fireEvent.change(role, { target: { value: 'organiser' } });
      const sure = screen.getByRole('button', { name: 'Yes, change it' });
      fireEvent.click(sure);
      await vi.waitFor(() => expect(sure).toBeDisabled());
      expect(screen.getByRole('button', { name: 'Keep' })).toBeDisabled();
      fireEvent.click(sure);
      expect(sent(calls, 'POST /admin/users/2/role')).toHaveLength(1);
      release();
      await vi.waitFor(() => expect(screen.queryByRole('group')).toBeNull());
    });
  });

  it('shows a refusal in the row', async () => {
    mockApi(
      answers({
        'POST /admin/users/2/lock': {
          status: 409,
          body: { ok: false, error: 'last_admin', message: 'The last admin cannot be removed.' },
        },
      })
    );
    renderApp('/admin/users');
    fireEvent.click(await screen.findByLabelText('Locked for bert'));
    yes();
    const row = screen.getByText('bert').closest('tr');
    expect(await within(row).findByText('The last admin cannot be removed.')).toBeInTheDocument();
  });

  it('resets a password with a new salt and auth key, never the password', async () => {
    const calls = mockApi(answers({ 'POST /admin/users/2/password': { body: { ok: true } } }));
    renderApp('/admin/users');
    fireEvent.click(await screen.findByRole('button', { name: 'Reset password' }));
    const field = screen.getByLabelText('New password for bert');
    // The shared password rules are checked here: the server cannot see the password.
    fireEvent.change(field, { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set' }));
    expect(await screen.findByText(/at least 10 characters/)).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /admin/users/2/password')).toBe(false);

    fireEvent.change(field, { target: { value: 'brand-new-pass-1' } });
    // A typo in the repeat: nothing is sent, the message shows at the field.
    const again = screen.getByLabelText('Repeat password for bert');
    fireEvent.change(again, { target: { value: 'brand-new-pass-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set' }));
    expect(await screen.findByText(PASSWORDS_DIFFER)).toBeInTheDocument();
    expect(again).toHaveAttribute('aria-invalid', 'true');
    expect(calls.some((c) => c.key === 'POST /admin/users/2/password')).toBe(false);

    fireEvent.change(again, { target: { value: 'brand-new-pass-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set' }));
    expect(await screen.findByText(/Password reset/)).toBeInTheDocument();
    const { body } = calls.find((c) => c.key === 'POST /admin/users/2/password');
    expect(Object.keys(body).sort()).toEqual(['authKey', 'salt']);
    expect(body.authKey).toBe((await deriveAccountKeys('brand-new-pass-1', body.salt)).authKey);
    expect(JSON.stringify(calls.map((c) => c.body))).not.toContain('brand-new-pass-1');
  });

  describe('deleting an account', () => {
    const deletes = (calls) => calls.filter((c) => c.key === 'DELETE /admin/users/2');
    const lists = (calls) => calls.filter((c) => c.key === 'GET /admin/users?q=');
    const asked = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Delete account for bert' }));
      return screen.getByRole('group', { name: /^Delete the account bert\?/ });
    };
    // The account's own name is typed before the button works.
    const typeName = () =>
      fireEvent.change(screen.getByLabelText('Type \u201Cbert\u201D to confirm'), {
        target: { value: 'bert' },
      });

    it('asks first, naming the account; nothing is sent when the admin cancels', async () => {
      const calls = mockApi(answers({ 'DELETE /admin/users/2': { body: { ok: true } } }));
      renderApp('/admin/users');
      await asked();
      expect(screen.getByRole('button', { name: 'Delete the account' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
      expect(screen.queryByRole('group')).toBeNull();
      expect(deletes(calls)).toEqual([]);
    });

    it('stays locked until the name is typed, then deletes and reloads the list', async () => {
      const calls = mockApi(answers({ 'DELETE /admin/users/2': { body: { ok: true } } }));
      renderApp('/admin/users');
      await asked();
      const sure = screen.getByRole('button', { name: 'Delete the account' });
      fireEvent.click(sure);
      expect(deletes(calls)).toEqual([]);
      typeName();
      expect(sure).toBeEnabled();
      fireEvent.click(sure);
      await vi.waitFor(() => expect(lists(calls)).toHaveLength(2));
      expect(deletes(calls)).toHaveLength(1);
    });

    it('shows a refusal in the row', async () => {
      const message = 'The last admin cannot be removed.';
      mockApi(
        answers({
          'DELETE /admin/users/2': {
            status: 409,
            body: { ok: false, error: 'last_admin', message },
          },
        })
      );
      renderApp('/admin/users');
      await asked();
      typeName();
      fireEvent.click(screen.getByRole('button', { name: 'Delete the account' }));
      const row = screen.getByText('bert').closest('tr');
      expect(await within(row).findByText(message)).toBeInTheDocument();
    });
  });
});

describe('audit page', () => {
  it('lists entries in the order the server gives (newest first)', async () => {
    mockApi({
      ...signedIn(admin),
      'GET /admin/audit': {
        body: {
          ok: true,
          entries: [
            {
              id: 2,
              at: '2026-10-17T03:00:00.000Z',
              actor: 'ada',
              action: 'user.lock',
              targetType: 'user',
              targetId: '2',
              before: { locked: false },
              after: { locked: true },
            },
            {
              id: 1,
              at: '2026-10-17T02:00:00.000Z',
              actor: 'ada',
              action: 'user.role',
              targetType: 'user',
              targetId: '2',
              before: { role: 'member' },
              after: { role: 'organiser' },
            },
          ],
        },
      },
    });
    renderApp('/admin/audit');
    await screen.findByText('user.lock');
    const rows = screen.getAllByRole('row');
    expect(rows.slice(1).map((r) => within(r).getAllByRole('cell')[2].textContent)).toEqual([
      'user.lock',
      'user.role',
    ]);
    // The site's one date format, in the device's zone (plain spaces, as the matcher compares).
    expect(rows[1]).toHaveTextContent(formatWhen('2026-10-17T03:00:00.000Z').replace(/\s/g, ' '));
  });
});
