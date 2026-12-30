// ============================================================
// File:        unread.test.jsx
// Path:        client/src/chat/unread.test.jsx
// Project:     Seasonal Entertainment
// Description: The unread counters in the browser: a room's count shows in the full chat's room
//              list and on the tab and the sidebar's "Chat" item; showing the room's newest
//              message moves the read marker; an "activity" or "read" event from the server (a
//              message elsewhere, a read in another tab, an account deleted with messages in a
//              room) recounts everything; 0 shows nothing,
//              more than 99 shows "99+"; guests have no counters and ask for none.
// ============================================================

import { act, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { GENERAL, HELP, messagesAnswer, roomMessage, roomsAnswer } from '../test/chatFixtures.js';
import { FakeSocket, installFakeSocket } from '../test/fakeSocket.js';
import { GUEST, mockApi, signedIn } from '../test/mockApi.js';
import { badgeText } from './unread.js';
import { renderApp } from '../test/renderApp.jsx';

const ROOMS = [GENERAL, HELP];
const msg = (id) =>
  roomMessage(id, { author: 'zoe', authorId: 8, createdAt: '2026-10-18T09:00:00.000Z' });

let counts;
let calls;
installFakeSocket();
beforeEach(() => {
  counts = { general: 0, help: 4 };
});

function chatPage(session) {
  calls = mockApi({
    ...session,
    'GET /chat/rooms': roomsAnswer(ROOMS),
    'GET /chat/rooms/general/messages': messagesAnswer([msg(20), msg(21)]),
    'GET /chat/favourites': { body: { ok: true, rooms: [], users: [] } },
    'GET /chat/unread': () => ({
      body: {
        ok: true,
        rooms: ROOMS.map((r) => ({ slug: r.slug, count: counts[r.slug] })),
        direct: [],
      },
    }),
    'POST /chat/rooms/general/read': { body: { ok: true } },
  });
  renderApp('/chat');
}

const roomList = () => screen.getByRole('navigation', { name: 'Rooms' });

it("shows each room's count and the totals; the shown room is marked read", async () => {
  chatPage(signedIn({ id: 1, username: 'mia', role: 'member' }));
  await screen.findByRole('navigation', { name: 'Rooms' }); // there once the rooms are in (RoomPanel)
  expect(
    await within(roomList()).findByRole('img', { name: '4 unread in Help' })
  ).toHaveTextContent('4');
  expect(within(roomList()).queryByRole('img', { name: /unread in General/ })).toBeNull();
  expect(screen.getByRole('tab', { name: /^Rooms ?4 unread$/ })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Chat: 4 unread room messages' })).toBeInTheDocument();
  // General shows its newest message: the marker moves to it.
  await vi.waitFor(() =>
    expect(calls.find((c) => c.key === 'POST /chat/rooms/general/read')?.body).toEqual({
      lastId: 21,
    })
  );
});

it('recounts on the server events (a message elsewhere, a read in another tab)', async () => {
  chatPage(signedIn({ id: 1, username: 'mia', role: 'member' }));
  await screen.findByRole('navigation', { name: 'Rooms' }); // there once the rooms are in (RoomPanel)
  await within(roomList()).findByRole('img', { name: '4 unread in Help' });
  counts.help = 5;
  act(() => FakeSocket.all.at(-1).push({ type: 'activity', room: 'help' }));
  expect(
    await within(roomList()).findByRole('img', { name: '5 unread in Help' })
  ).toBeInTheDocument();
  counts.help = 0;
  act(() => FakeSocket.all.at(-1).push({ type: 'read' }));
  await vi.waitFor(() => expect(within(roomList()).queryByRole('img')).toBeNull());
  expect(screen.getByRole('link', { name: 'Chat' })).toBeInTheDocument();
});

it('applies what an event carries without asking again; asks again only when it cannot', async () => {
  chatPage(signedIn({ id: 1, username: 'mia', role: 'member' }));
  await screen.findByRole('navigation', { name: 'Rooms' });
  await within(roomList()).findByRole('img', { name: '4 unread in Help' });
  const loads = () => calls.filter((c) => c.key === 'GET /chat/unread').length;
  const before = loads();
  const push = (event) => act(() => FakeSocket.all.at(-1).push(event));
  push({ type: 'activity', room: 'help', id: 30, authorId: 8 });
  expect(await within(roomList()).findByRole('img', { name: '5 unread in Help' })).toBeVisible();
  // Her own message (another tab of hers) is no unread message.
  push({ type: 'activity', room: 'help', id: 31, authorId: 1 });
  push({ type: 'read', room: 'help', count: 2, mentions: 0 });
  expect(await within(roomList()).findByRole('img', { name: '2 unread in Help' })).toBeVisible();
  push({ type: 'muted', room: 'help', muted: true });
  push({ type: 'presence' });
  await vi.waitFor(() => expect(screen.getByRole('link', { name: 'Chat' })).toBeInTheDocument());
  expect(loads()).toBe(before);
  // A hidden message names no room: the counters are loaded afresh.
  counts.help = 7;
  push({ type: 'activity' });
  await vi.waitFor(() => expect(loads()).toBe(before + 1));
});

it("an account deleted with messages in a room not shown: that room's badge drops them", async () => {
  chatPage(signedIn({ id: 1, username: 'mia', role: 'member' }));
  await screen.findByRole('navigation', { name: 'Rooms' });
  await within(roomList()).findByRole('img', { name: '4 unread in Help' });
  // Three of Help's four were the deleted account's (server: chat/accountData.js): this page
  // shows General, so it hears only Help's "activity", and counts again.
  counts.help = 1;
  act(() => FakeSocket.all.at(-1).push({ type: 'activity', room: 'help' }));
  expect(
    await within(roomList()).findByRole('img', { name: '1 unread in Help' })
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /^Chat: 1 unread room message/ })).toBeInTheDocument();
});

it('guests have no counters and ask for none', async () => {
  counts.help = 4;
  chatPage(GUEST);
  await screen.findByText('message 21');
  expect(screen.queryByRole('img', { name: /unread/ })).toBeNull();
  expect(calls.some((c) => c.key === 'GET /chat/unread')).toBe(false);
  expect(calls.some((c) => c.key.endsWith('/read'))).toBe(false);
});

it('shows "99+" above 99', () => {
  expect([0, 7, 99, 100, 2500].map(badgeText)).toEqual(['0', '7', '99', '99+', '99+']);
});
