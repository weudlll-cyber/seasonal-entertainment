// ============================================================
// File:        teamOnly.test.jsx
// Path:        client/src/calls/teamOnly.test.jsx
// Project:     Seasonal Entertainment
// Description: Team-only calls on the client (docs/CALLS.md, "Team-only calls"): the "Team only"
//              box of the new-call form (off by default, sent as teamOnly); the badge on the
//              call's card, its page and its entry in the event lists; "Open to everyone" for
//              organisers and admins, only after the confirmation, once, with the page loaded
//              again; no button for a viewer who cannot manage; nothing at all on a public call.
// ============================================================

import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import CallEventItem from '../pages/CallEventItem.jsx';
import { installFakeSocket } from '../test/fakeSocket.js';
import { mockApi, signedIn } from '../test/mockApi.js';
import { rooms } from '../test/fakeLiveKit.js';
import { renderApp } from '../test/renderApp.jsx';

vi.mock('livekit-client', () => import('../test/fakeLiveKit.js'));

installFakeSocket();
beforeEach(() => {
  rooms.length = 0;
});

const CALL = (id, title, extra = {}) => ({
  id,
  title,
  status: 'scheduled',
  description: '',
  createdBy: 'olga',
  chatRoom: `call-${id}`,
  scheduledFor: null,
  startedAt: null,
  endedAt: null,
  teamOnly: false,
  ...extra,
});
const OLGA = signedIn({ username: 'olga', role: 'organiser' });
const listOf = (upcoming, canManage = true) => ({
  'GET /calls/summary': { body: { ok: true, configured: true, live: false } },
  'GET /calls': {
    body: {
      ok: true,
      configured: true,
      canManage,
      calls: { live: [], upcoming, recent: [] },
    },
  },
  'GET /calls/bot-occurrences': { body: { ok: true, occurrences: [] } },
});
const card = (title) => screen.findByRole('heading', { name: new RegExp(`^${title}`) });

it('the new-call form has a "Team only" box, off by default, sent as teamOnly', async () => {
  const calls = mockApi({
    ...OLGA,
    ...listOf([]),
    'POST /calls': { status: 201, body: { ok: true } },
  });
  await renderApp('/calls');
  const form = await screen.findByRole('form', { name: 'New call' });
  const box = within(form).getByRole('checkbox', { name: /^Team only/ });
  expect(box).not.toBeChecked();
  fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Staff sync' } });
  fireEvent.change(within(form).getByLabelText('Planned start (optional)'), {
    target: { value: '2026-10-20T19:30' },
  });
  fireEvent.click(box);
  fireEvent.click(within(form).getByRole('button', { name: 'Create call' }));
  await screen.findByRole('form', { name: 'New call' });
  const created = calls.find((c) => c.key === 'POST /calls');
  expect(created.body).toMatchObject({ title: 'Staff sync', teamOnly: true });
});

it('a team-only card wears the badge; "Open to everyone" asks, then opens once', async () => {
  const calls = mockApi({
    ...OLGA,
    ...listOf([CALL(2, 'Staff sync', { teamOnly: true }), CALL(3, 'Open call')]),
    'POST /calls/2/open': { body: { ok: true } },
  });
  await renderApp('/calls');
  const staff = (await card('Staff sync')).closest('li');
  expect(within(staff).getByText('Team only')).toBeVisible();
  // A public call: no badge, no button.
  const open = (await card('Open call')).closest('li');
  expect(within(open).queryByText('Team only')).toBeNull();
  expect(within(open).queryByRole('button', { name: /to everyone/ })).toBeNull();

  fireEvent.click(within(staff).getByRole('button', { name: 'Open to everyone' }));
  const asked = within(staff).getByRole('group');
  expect(asked).toHaveTextContent('cannot be made team only again');
  fireEvent.click(within(asked).getByRole('button', { name: 'Keep' }));
  expect(within(staff).queryByRole('group')).toBeNull();
  expect(calls.some((c) => c.key === 'POST /calls/2/open')).toBe(false);
  fireEvent.click(within(staff).getByRole('button', { name: 'Open to everyone' }));
  fireEvent.click(
    within(within(staff).getByRole('group')).getByRole('button', { name: 'Open to everyone' })
  );
  await vi.waitFor(() =>
    expect(calls.filter((c) => c.key === 'POST /calls/2/open')).toHaveLength(1)
  );
  // The list is loaded again after the change.
  await vi.waitFor(() =>
    expect(calls.filter((c) => c.key === 'GET /calls').length).toBeGreaterThanOrEqual(2)
  );
});

it('a viewer who cannot manage sees the badge and no button', async () => {
  mockApi({
    ...signedIn({ username: 'mia', role: 'member' }),
    ...listOf([CALL(2, 'Staff sync', { teamOnly: true })], false),
  });
  await renderApp('/calls');
  const staff = (await card('Staff sync')).closest('li');
  expect(within(staff).getByText('Team only')).toBeVisible();
  expect(within(staff).queryByRole('button', { name: /to everyone/ })).toBeNull();
});

it("the call's page: the badge and the button for the team, the badge gone once opened", async () => {
  let opened = false;
  const page = () => ({
    body: {
      ok: true,
      call: CALL(7, 'Staff sync', { teamOnly: !opened }),
      canManage: true,
    },
  });
  const calls = mockApi({
    ...OLGA,
    'GET /calls/7': () => page(),
    'POST /calls/7/open': () => {
      opened = true;
      return { body: { ok: true } };
    },
    'GET /chat/rooms?include=call-7': {
      body: {
        ok: true,
        rooms: [{ slug: 'call-7', name: 'Call: Staff sync', canWrite: true }],
        me: {},
      },
    },
    'GET /chat/rooms/call-7/messages': { body: { ok: true, messages: [] } },
  });
  await renderApp('/calls/7');
  const heading = await screen.findByRole('heading', { level: 1, name: /Staff sync/ });
  expect(within(heading).getByText('Team only')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Open to everyone' }));
  fireEvent.click(
    within(screen.getByRole('group')).getByRole('button', { name: 'Open to everyone' })
  );
  await vi.waitFor(() => expect(calls.some((c) => c.key === 'POST /calls/7/open')).toBe(true));
  await vi.waitFor(() => expect(within(heading).queryByText('Team only')).toBeNull());
  expect(screen.queryByRole('button', { name: /to everyone/ })).toBeNull();
});

it('an event-list entry of a team-only call wears the badge, a public one does not', () => {
  const entry = (teamOnly) => ({
    id: 7,
    name: 'Staff sync',
    start: Date.now(),
    live: false,
    teamOnly,
  });
  const shown = (teamOnly) =>
    render(
      <MemoryRouter>
        <ul>
          <CallEventItem entry={entry(teamOnly)} timeZone="UTC" />
        </ul>
      </MemoryRouter>
    );
  const team = shown(true);
  expect(screen.getByText('Team only')).toBeVisible();
  team.unmount();
  shown(false);
  expect(screen.queryByText('Team only')).toBeNull();
});
