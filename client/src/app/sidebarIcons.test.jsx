// ============================================================
// File:        sidebarIcons.test.jsx
// Path:        client/src/app/sidebarIcons.test.jsx
// Project:     Seasonal Entertainment
// Description: When the sidebar shows icons only (data-icons, useIconsOnly.js): on a call page's
//              collapsed rail from 760px, not expanded and not on a phone; on other pages from
//              760px up to 75rem and not on a wider window. The two limits are typed in the hook
//              and in SidebarRail.css and SidebarCompact.css (CSS cannot read a constant): this
//              test fails when one is changed without the others.
// ============================================================

import { readFileSync } from 'node:fs';
import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeSocket } from '../test/fakeSocket.js';
import { mockApi, signedIn } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';
import { COMPACT_QUERY, DESKTOP_QUERY } from './useIconsOnly.js';

const CALL = {
  id: 7,
  title: 'Town hall',
  status: 'live',
  description: '',
  createdBy: 'olga',
  chatRoom: 'call-7',
  scheduledFor: null,
  startedAt: '2026-10-19T18:00:00Z',
  endedAt: null,
};
const answers = {
  ...signedIn({ username: 'mia', role: 'member' }),
  'GET /calls/7': { body: { ok: true, call: CALL, canManage: false } },
  'GET /calls': {
    body: {
      ok: true,
      configured: true,
      canManage: false,
      calls: { live: [], upcoming: [], recent: [] },
    },
  },
  'GET /chat/rooms?include=call-7': {
    body: {
      ok: true,
      rooms: [{ slug: 'call-7', name: 'Call: Town hall', canWrite: true }],
      me: {},
    },
  },
  'GET /chat/rooms/call-7/messages': { body: { ok: true, messages: [] } },
};
const sidebar = () => document.querySelector('header.sidebar');

// A window: which of the sidebar's two queries it matches (a phone matches neither).
const window_ = { phone: [], narrow: [DESKTOP_QUERY, COMPACT_QUERY], wide: [DESKTOP_QUERY] };
const inWindow = (name) =>
  vi.stubGlobal('matchMedia', (query) => ({
    matches: window_[name].includes(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

installFakeSocket();
beforeEach(() => {
  localStorage.clear();
  mockApi(answers);
});

describe('a page with the normal sidebar', () => {
  it.each([
    ['phone', false],
    ['narrow', true],
    ['wide', false],
  ])('on a %s window shows icons only: %s', async (name, icons) => {
    inWindow(name);
    await renderApp('/calls');
    await screen.findByRole('heading', { name: 'Calls' });
    expect(sidebar().hasAttribute('data-icons')).toBe(icons);
  });
});

describe("a call page's rail", () => {
  it.each([
    ['phone', false],
    ['narrow', true],
    ['wide', true],
  ])('on a %s window, collapsed, shows icons only: %s; expanded never', async (name, icons) => {
    inWindow(name);
    await renderApp('/calls/7');
    await screen.findByRole('heading', { name: /Town hall/ });
    expect(sidebar().hasAttribute('data-icons')).toBe(icons);
    fireEvent.click(screen.getByRole('button', { name: 'Expand menu' }));
    expect(sidebar()).toHaveAttribute('data-expanded', 'true');
    expect(sidebar()).not.toHaveAttribute('data-icons');
  });
});

it.each([
  ['SidebarRail.css', DESKTOP_QUERY],
  ['SidebarCompact.css', COMPACT_QUERY],
])("%s switches at the hook's limit", (file, query) => {
  expect(readFileSync(new URL(file, import.meta.url), 'utf8')).toContain(`@media ${query} {`);
});
