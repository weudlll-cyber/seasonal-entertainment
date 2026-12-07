// ============================================================
// File:        chatPins.test.jsx
// Path:        client/src/chat/chatPins.test.jsx
// Project:     Seasonal Entertainment
// Description: Guards the pin bar (PinBar.jsx, usePins.js; docs/CHAT.md "Pinned messages"):
//              the current pin's sender and text with "n of m", paging both ways; a jump to a
//              pinned message in the list outlines it, a jump to an older one loads the page
//              around it with "Back to latest", which brings the newest messages back; a pin
//              added or removed live shows at once; the pin mark and the moderators' Pin /
//              Unpin; and no pin bar (nor a request for pins) in the low form or in the chat
//              embedded in a game, low or tall.
// ============================================================

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../app/App.jsx';
import { LOW_CHAT_QUERY } from '../embed/useLowFrame.js';
import { SessionProvider } from '../session/SessionContext.jsx';
import { FakeSocket } from '../test/fakeSocket.js';
import { GUEST, NO_KEY, mockApi } from '../test/mockApi.js';
import { ChatPanel } from './index.js';

const msg = (id, fields) => ({
  id,
  room: 'general',
  author: `user${id}`,
  authorSteps: [],
  isGuest: false,
  isSystem: false,
  kind: 'text',
  body: `message ${id}`,
  mentions: [],
  media: null,
  file: null,
  preview: null,
  pinned: false,
  createdAt: '2026-12-07T18:00:00.000Z',
  hiddenAt: null,
  ...fields,
});
const pin = (id) => ({ id, pinnedAt: '2026-12-07T19:00:00.000Z', message: msg(id) });
// The newest page: messages 101..103; message 102 and the older message 5 are pinned.
const NEWEST = [msg(101), msg(102, { pinned: true }), msg(103)];
const AROUND_5 = [msg(4), msg(5, { pinned: true }), msg(6)];
const rooms = (moderator) => ({
  body: {
    ok: true,
    rooms: [{ slug: 'general', name: 'General', canWrite: true }],
    me: { guestName: null, moderator },
  },
});

let calls;
function show({ pins = [pin(102), pin(5)], moderator = false, panel = {} } = {}) {
  calls = mockApi({
    ...GUEST,
    'GET /chat/rooms': rooms(moderator),
    'GET /chat/rooms/general/messages': { body: { ok: true, messages: NEWEST } },
    'GET /chat/rooms/general/messages?around=5': {
      body: { ok: true, messages: AROUND_5, newest: false },
    },
    'GET /chat/rooms/general/pins': { body: { ok: true, pins } },
    'POST /chat/messages/103/pin': { body: { ok: true } },
  });
  render(
    <SessionProvider>
      <ChatPanel room="general" variant="full" {...panel} />
    </SessionProvider>
  );
}

const bar = () => screen.findByRole('region', { name: 'Pinned messages' });
const push = (event) => act(() => FakeSocket.all.at(-1).push({ ...event, room: 'general' }));
// A message's item in the list (its text shows in the bar too).
const item = async (n) =>
  (
    await within(screen.getByRole('list', { name: 'Messages in General' })).findByText(
      `message ${n}`
    )
  ).closest('li');
const pinRequests = () => calls.filter((c) => c.key.endsWith('/pins'));

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
});

describe('the pin bar', () => {
  it('shows the newest pin first and pages through the pins both ways', async () => {
    show();
    const region = await bar();
    expect(within(region).getByText('1 of 2')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: /from user102: message 102/ })).toBeTruthy();
    fireEvent.click(within(region).getByRole('button', { name: 'Next pinned message' }));
    expect(within(region).getByText('2 of 2')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: /from user5: message 5/ })).toBeTruthy();
    // Past the end it starts over; back from the first it goes to the last.
    fireEvent.click(within(region).getByRole('button', { name: 'Next pinned message' }));
    expect(within(region).getByText('1 of 2')).toBeInTheDocument();
    fireEvent.click(within(region).getByRole('button', { name: 'Previous pinned message' }));
    expect(within(region).getByText('2 of 2')).toBeInTheDocument();
  });

  it('is not there without pins, and one pin has no arrows', async () => {
    show({ pins: [pin(102)] });
    const region = await bar();
    expect(within(region).getByText('1 of 1')).toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: 'Next pinned message' })).toBeNull();
    push({ type: 'unpinned', id: 102 });
    expect(screen.queryByRole('region', { name: 'Pinned messages' })).toBeNull();
  });

  it('jumps to a pinned message in the list and outlines it', async () => {
    show();
    const region = await bar();
    fireEvent.click(within(region).getByRole('button', { name: /from user102/ }));
    await waitFor(async () => expect(await item(102)).toHaveClass('chat-message--focus'));
    expect(calls.some((c) => c.key.includes('around'))).toBe(false);
  });

  it('jumps to an older message through the page around it, then back to the latest', async () => {
    show();
    const region = await bar();
    fireEvent.click(within(region).getByRole('button', { name: 'Next pinned message' }));
    fireEvent.click(within(region).getByRole('button', { name: /from user5/ }));
    await waitFor(async () => expect(await item(5)).toHaveClass('chat-message--focus'));
    expect(screen.queryByText('message 103')).toBeNull();
    // A new message meanwhile does not land on the older page.
    push({ type: 'message', message: msg(104) });
    expect(screen.queryByText('message 104')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to latest' }));
    expect(await item(103)).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Messages in General' });
    expect(within(list).queryByText('message 5')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Back to latest' })).toBeNull();
  });

  it('follows pins added and removed live, with the pin mark in the list', async () => {
    show({ pins: [pin(102)] });
    const region = await bar();
    expect(screen.getAllByRole('img', { name: 'Pinned' })).toHaveLength(1);
    push({ type: 'pinned', pin: pin(103) });
    expect(within(region).getByText('1 of 2')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: /from user103/ })).toBeTruthy();
    expect(screen.getAllByRole('img', { name: 'Pinned' })).toHaveLength(2);
    push({ type: 'unpinned', id: 103 });
    push({ type: 'hidden', id: 102 });
    expect(screen.queryByRole('region', { name: 'Pinned messages' })).toBeNull();
  });

  it('offers moderators Pin and Unpin in the message menu, others neither', async () => {
    show({ moderator: true });
    await bar();
    const actions = (n) =>
      screen.getByRole('button', { name: `Actions for the message from user${n}` });
    fireEvent.click(actions(102));
    expect(screen.getByRole('menuitem', { name: 'Unpin' })).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    fireEvent.click(actions(103));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pin' }));
    await waitFor(() => expect(calls.map((c) => c.key)).toContain('POST /chat/messages/103/pin'));
  });

  it('members see no Pin in the menu', async () => {
    show();
    await bar();
    fireEvent.click(screen.getByRole('button', { name: 'Actions for the message from user103' }));
    expect(screen.queryByRole('menuitem', { name: 'Pin' })).toBeNull();
  });

  it('the low form shows no pin bar and asks for no pins', async () => {
    show({ panel: { variant: 'compact', low: true } });
    await screen.findByText('message 103');
    expect(screen.queryByRole('region', { name: 'Pinned messages' })).toBeNull();
    expect(pinRequests()).toEqual([]);
  });
});

describe('the chat embedded in a game', () => {
  let low;
  beforeEach(() => {
    low = false;
    vi.stubGlobal('matchMedia', (query) => ({
      get matches() {
        return query === LOW_CHAT_QUERY && low;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    Object.defineProperty(document, 'referrer', {
      value: `${window.location.origin}/games/race`,
      configurable: true,
    });
  });
  afterEach(() => {
    Object.defineProperty(document, 'referrer', { value: '', configurable: true });
  });

  it.each([
    ['tall', false],
    ['low', true],
  ])('shows no pin bar in a %s frame and asks for no pins', async (_name, isLow) => {
    low = isLow;
    calls = mockApi({
      ...GUEST,
      ...NO_KEY,
      'GET /chat/rooms': rooms(false),
      'GET /chat/rooms/general/messages': { body: { ok: true, messages: NEWEST } },
      'GET /chat/rooms/general/pins': { body: { ok: true, pins: [pin(102)] } },
    });
    render(
      <MemoryRouter initialEntries={['/embed/chat?room=general']}>
        <App />
      </MemoryRouter>
    );
    await screen.findByText(isLow ? 'message 103' : /message 103/);
    expect(screen.queryByRole('region', { name: 'Pinned messages' })).toBeNull();
    expect(pinRequests()).toEqual([]);
  });
});
