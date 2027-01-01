// ============================================================
// File:        callsPage.test.jsx
// Path:        client/src/calls/callsPage.test.jsx
// Project:     Seasonal Entertainment
// Description: /calls and the sidebar's Calls item (docs/CALLS.md): live, upcoming and recent
//              calls; organisers create, start and end calls there (members see no controls);
//              without a call service admins see "not configured" and everyone else no Calls
//              item; the item shows the LIVE badge while a call is live; every empty list says
//              so on a card, never a bare "None."; the Calls header and the item's Winter dot; a
//              planned call offers "Add to calendar" to everyone and "Remind me on this site"
//              to members, which sets and removes the reminder; dates in the site's one English
//              format even under a German browser.
// ============================================================

import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { GUEST, mockApi, signedIn } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';

const CALL = (id, title, status, extra = {}) => ({
  id,
  title,
  status,
  description: '',
  createdBy: 'olga',
  chatRoom: `call-${id}`,
  scheduledFor: null,
  startedAt: status === 'live' ? '2026-10-19T18:00:00Z' : null,
  endedAt: status === 'ended' ? '2026-10-18T19:00:00Z' : null,
  ...extra,
});
const LISTS = {
  live: [CALL(1, 'Town hall', 'live')],
  upcoming: [CALL(2, 'Race night', 'scheduled')],
  recent: [CALL(3, 'Launch', 'ended')],
};
const configured = (live, canManage) => ({
  'GET /calls/summary': { body: { ok: true, configured: true, live } },
  'GET /calls': { body: { ok: true, configured: true, canManage, calls: LISTS } },
});

it('every empty list shows its card, never "None."', async () => {
  mockApi({
    ...GUEST,
    'GET /calls/summary': { body: { ok: true, configured: true, live: false } },
    'GET /calls': {
      body: {
        ok: true,
        configured: true,
        canManage: false,
        calls: { live: [], upcoming: [], recent: [] },
      },
    },
  });
  await renderApp('/calls');
  expect(
    await within(await section('Upcoming')).findByText('No call is planned yet')
  ).toBeVisible();
  expect(within(await section('Recent')).getByText('No calls yet')).toBeVisible();
  expect(screen.queryByText('None.')).toBeNull();
});

it('a planned call: the calendar file for everyone, the reminder toggle for members', async () => {
  const planned = CALL(2, 'Race night', 'scheduled', { scheduledFor: '2026-10-25T18:00:00Z' });
  const lists = (reminders) => ({
    'GET /calls/summary': { body: { ok: true, configured: true, live: false } },
    'GET /calls': {
      body: {
        ok: true,
        configured: true,
        canManage: false,
        calls: { live: [], upcoming: [planned], recent: [] },
        reminders,
      },
    },
  });
  mockApi({ ...GUEST, ...lists([]) });
  const view = await renderApp('/calls');
  expect(await screen.findByRole('link', { name: 'Add to calendar: Race night' })).toHaveAttribute(
    'href',
    '/api/calls/2/calendar.ics'
  );
  expect(screen.queryByRole('button', { name: /Remind me/ })).toBeNull();
  view.unmount();

  const calls = mockApi({
    ...signedIn({ username: 'mia', role: 'member' }),
    ...lists([]),
    'PUT /calls/2/reminder': { body: { ok: true, reminder: true } },
    'DELETE /calls/2/reminder': { body: { ok: true, reminder: false } },
  });
  await renderApp('/calls');
  const toggle = await screen.findByRole('button', {
    name: 'Remind me on this site: Race night',
  });
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(toggle);
  await vi.waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'true'));
  fireEvent.click(toggle);
  await vi.waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'false'));
  expect(calls.map((c) => c.key)).toEqual(
    expect.arrayContaining(['PUT /calls/2/reminder', 'DELETE /calls/2/reminder'])
  );
});

it("dates are the site's English format, also in a German browser", async () => {
  // A German browser: every date format without an explicit language comes out German.
  const RealFormat = Intl.DateTimeFormat;
  const realToLocale = Date.prototype.toLocaleString;
  const format = vi
    .spyOn(Intl, 'DateTimeFormat')
    .mockImplementation(function german(locale, options) {
      return new RealFormat(locale ?? 'de-DE', options);
    });
  const toLocale = vi
    .spyOn(Date.prototype, 'toLocaleString')
    .mockImplementation(function german(locale, options) {
      return realToLocale.call(this, locale ?? 'de-DE', options);
    });
  // The site leaves the year out only inside the current one: only `Date` is pinned, to October 2026.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-01T12:00:00Z') });
  try {
    const planned = CALL(2, 'Race night', 'scheduled', { scheduledFor: '2026-10-25T12:00:00Z' });
    const ended = CALL(3, 'Launch', 'ended', { endedAt: '2026-10-18T12:00:00Z' });
    mockApi({
      ...GUEST,
      'GET /calls/summary': { body: { ok: true, configured: true, live: false } },
      'GET /calls': {
        body: {
          ok: true,
          configured: true,
          canManage: false,
          calls: { live: [], upcoming: [planned], recent: [ended] },
        },
      },
    });
    await renderApp('/calls');
    const upcoming = await section('Upcoming');
    expect(within(upcoming).getByText(/^Planned for /)).toHaveTextContent(
      /^Planned for Sunday 25 October, \d\d:\d\d \S+$/
    );
    expect(within(await section('Recent')).getByText(/^Ended /)).toHaveTextContent(
      /^Ended Sunday 18 October, \d\d:\d\d \S+$/
    );
  } finally {
    vi.useRealTimers();
    format.mockRestore();
    toLocale.mockRestore();
  }
});

const section = (name) => screen.findByRole('region', { name });
const callsLink = () => screen.findByRole('link', { name: /^Calls/ });

it('with nothing live: the "No call is live right now" card; the Calls header and dot', async () => {
  mockApi({
    ...GUEST,
    'GET /calls/summary': { body: { ok: true, configured: true, live: false } },
    'GET /calls': {
      body: { ok: true, configured: true, canManage: false, calls: { ...LISTS, live: [] } },
    },
  });
  await renderApp('/calls');
  const live = await section('Live now');
  expect(await within(live).findByText('No call is live right now')).toBeInTheDocument();
  expect(within(await section('Upcoming')).queryByText('No call is live right now')).toBeNull();
  // The header shows the play-button quarter beside the title.
  const title = screen.getByRole('heading', { level: 1, name: 'Calls' });
  const mark = title.closest('.page-header').querySelector('.page-header__mark');
  expect(mark).toHaveAttribute('src', '/brand/quarter-calls.webp');
  expect((await callsLink()).querySelector('.nav-item__dot--winter')).not.toBeNull();
});

it('lists live, upcoming and recent calls; members get no controls', async () => {
  mockApi({ ...signedIn({ username: 'mia', role: 'member' }), ...configured(true, false) });
  await renderApp('/calls');
  expect(await within(await section('Live now')).findByText('Town hall')).toBeInTheDocument();
  expect(within(await section('Upcoming')).getByText('Race night')).toBeInTheDocument();
  expect(within(await section('Recent')).getByText('Launch')).toBeInTheDocument();
  expect(screen.queryByRole('form', { name: 'New call' })).toBeNull();
  expect(screen.queryByRole('button', { name: /^(Start|End|Cancel) / })).toBeNull();
  // The sidebar's item says a call is live (the red badge is its picture).
  expect(await screen.findByRole('link', { name: 'Calls: a call is live' })).toBeInTheDocument();
});

it('organisers create, start and end calls', async () => {
  const calls = mockApi({
    ...signedIn({ username: 'olga', role: 'organiser' }),
    ...configured(false, true),
    'POST /calls': { status: 201, body: { ok: true } },
    'POST /calls/2/start': { body: { ok: true } },
    'POST /calls/1/end': { body: { ok: true } },
    'GET /calls/bot-occurrences': { body: { ok: true, occurrences: [] } },
  });
  await renderApp('/calls');
  const form = await screen.findByRole('form', { name: 'New call' });
  fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Q&A' } });
  fireEvent.change(within(form).getByLabelText('Planned start (optional)'), {
    target: { value: '2026-10-20T19:30' },
  });
  fireEvent.click(within(form).getByRole('button', { name: 'Create call' }));
  await screen.findByRole('button', { name: 'Start Race night' });
  const created = calls.find((c) => c.key === 'POST /calls');
  expect(created.body).toEqual({
    title: 'Q&A',
    description: '',
    scheduledFor: new Date('2026-10-20T19:30').toISOString(),
    botOccurrenceId: null,
    recordFromStart: false,
    sharedWithGames: false,
    teamOnly: false,
  });

  fireEvent.click(screen.getByRole('button', { name: 'Start Race night' }));
  // One change at a time: a click while the first still runs is ignored, so it is repeated.
  await vi.waitFor(() => {
    fireEvent.click(screen.getByRole('button', { name: 'End Town hall for everyone' }));
    expect(calls.some((c) => c.key === 'POST /calls/1/end')).toBe(true);
  });
  await screen.findByRole('button', { name: 'Start Race night' });
  const keys = calls.map((c) => c.key);
  expect(keys).toContain('POST /calls/2/start');
  expect(keys).toContain('POST /calls/1/end');
  // Each change reloads the list and the sidebar's summary.
  expect(keys.filter((k) => k === 'GET /calls').length).toBeGreaterThanOrEqual(2);
  expect(keys.filter((k) => k === 'GET /calls/summary').length).toBeGreaterThanOrEqual(2);
});

it("a planned call linked to one channel's copy shows its event picked", async () => {
  // The bot keeps one occurrence per channel (41 and 42); the site lists them as entry 41, and
  // a link saved before that may name copy 42.
  const quiz = {
    id: 41,
    ids: [41, 42],
    name: 'Bot Quiz Night',
    start: Date.parse('2026-10-27T19:00:00Z'),
  };
  mockApi({
    ...signedIn({ username: 'olga', role: 'organiser' }),
    'GET /calls/summary': { body: { ok: true, configured: true, live: false } },
    'GET /calls': {
      body: {
        ok: true,
        configured: true,
        canManage: true,
        calls: {
          live: [],
          upcoming: [CALL(2, 'Race night', 'scheduled', { botOccurrenceId: 42 })],
          recent: [],
        },
      },
    },
    'GET /calls/bot-occurrences': { body: { ok: true, occurrences: [quiz] } },
  });
  await renderApp('/calls');
  const picker = await screen.findByLabelText('Event of Race night');
  await within(picker).findByRole('option', { name: /^Bot Quiz Night — / });
  expect(picker).toHaveValue('41');
});

it('without a call service: "not configured" for admins, no Calls item for others', async () => {
  const off = {
    'GET /calls/summary': { body: { ok: true, configured: false, live: false } },
    'GET /calls': { body: { ok: true, configured: false, canManage: false, calls: {} } },
  };
  mockApi({ ...signedIn({ username: 'ada', role: 'admin' }), ...off });
  const admin = await renderApp('/calls');
  expect(await screen.findByText(/Calls are not configured/)).toBeInTheDocument();
  expect(await callsLink()).toHaveAccessibleName('Calls');
  admin.unmount();

  mockApi({ ...GUEST, ...off });
  await renderApp('/');
  await screen.findByRole('link', { name: /^Chat/ });
  // The summary has answered (configured: false), and still no item.
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(screen.queryByRole('link', { name: /^Calls/ })).toBeNull();
});

it("organisers link a new call and a planned one to the event bot's occurrences", async () => {
  const quiz = {
    id: 41,
    ids: [41],
    name: 'Bot Quiz Night',
    start: Date.parse('2026-10-27T19:00:00Z'),
  };
  const calls = mockApi({
    ...signedIn({ username: 'olga', role: 'organiser' }),
    ...configured(false, true),
    'GET /calls/bot-occurrences': { body: { ok: true, occurrences: [quiz] } },
    'POST /calls': { status: 201, body: { ok: true } },
    'PUT /calls/2/event': { body: { ok: true } },
  });
  await renderApp('/calls');
  const form = await screen.findByRole('form', { name: 'New call' });
  const picker = within(form).getByLabelText('Event of the event bot (optional)');
  await within(picker).findByRole('option', { name: /^Bot Quiz Night — / });
  fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Quiz call' } });
  // Planned, so the form only creates it ("Start call now" is quickStart.test.jsx's).
  fireEvent.change(within(form).getByLabelText('Planned start (optional)'), {
    target: { value: '2026-10-27T19:00' },
  });
  fireEvent.change(picker, { target: { value: '41' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Create call' }));
  await vi.waitFor(() =>
    expect(calls.find((c) => c.key === 'POST /calls')?.body.botOccurrenceId).toBe(41)
  );
  // A planned call's card: its own picker; choosing sends the link at once.
  fireEvent.change(screen.getByLabelText('Event of Race night'), { target: { value: '41' } });
  await vi.waitFor(() =>
    expect(calls.find((c) => c.key === 'PUT /calls/2/event')?.body).toEqual({
      botOccurrenceId: 41,
    })
  );
});
