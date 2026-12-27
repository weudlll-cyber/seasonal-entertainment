// ============================================================
// File:        manageBotPages.test.jsx
// Path:        client/src/pages/manageBotPages.test.jsx
// Project:     Seasonal Entertainment
// Description: The two bot admin pages, Manage events (/manage-events) and Manage price bot
//              (/manage-price-bot), both BotAdminFrame with a bot of botAdminBots.js, and their sidebar
//              items (staffNavFor). Items: Manage events for organisers and admins, Manage price
//              bot for admins only (organisers do not get it, decided 2026-12-06); each only while
//              the server is set up for its bot (features.botAdmin, features.priceBotAdmin),
//              independent of the other. Pages (the same five cases for both, one table): the
//              page asks the bot's /health and shows the bot's page in a same-origin frame when
//              it answers, the message and Retry when not (Retry asks again); staff without 2FA
//              are led to set it up; a server without the feature asks nothing; whoever may not
//              manage the bot sees "Not allowed". Events only: the frame's theme and a network
//              failure.
// ============================================================

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { staffNavFor } from '../app/navigation.js';
import { GUEST, mockApi, signedIn, withFeatures } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';

const OLGA = signedIn({ username: 'olga', role: 'organiser' });
const ADA = signedIn({ username: 'ada', role: 'admin' });
const MIA = signedIn({ username: 'mia', role: 'member' });

// `staff` may manage the bot, `denied` may not (both signed-in users of the stand-in API).
const EVENTS = {
  label: 'Manage events',
  title: 'Event bot admin',
  name: "event bot's",
  path: '/manage-events',
  admin: '/bot-admin',
  health: 'GET /bot-admin/health',
  on: { botAdmin: true },
  staff: { username: 'olga', role: 'organiser' },
  denied: MIA,
};
const PRICE_BOT = {
  label: 'Manage price bot',
  title: 'Price bot admin',
  name: "price bot's",
  path: '/manage-price-bot',
  admin: '/price-bot-admin',
  health: 'GET /price-bot-admin/health',
  on: { priceBotAdmin: true },
  staff: { username: 'ada', role: 'admin' },
  denied: OLGA,
};

const healthy = (bot) => ({ [bot.health]: { body: { ok: true } } });
const messageOf = (bot) => `The ${bot.name} admin page does not answer right now.`;

beforeEach(() => localStorage.clear());

const manageLink = (label) =>
  within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('link', { name: label });

describe('the sidebar items', () => {
  it.each([
    [null, []],
    [{ role: 'member' }, []],
    [{ role: 'organiser' }, ['/banner', '/manage-events']],
    [{ role: 'admin' }, ['/admin', '/manage-events']],
  ])('events bot set up, %o: %o', (user, targets) => {
    expect(staffNavFor(user, EVENTS.on).map((item) => item.to)).toEqual(targets);
  });

  it('not set up: no staff account gets Manage events', () => {
    for (const role of ['organiser', 'admin']) {
      const targets = staffNavFor({ role }, { botAdmin: false }).map((item) => item.to);
      expect(targets).not.toContain('/manage-events');
    }
  });

  it('price bot: admins get it while it is set up, organisers never', () => {
    expect(staffNavFor({ role: 'admin' }, PRICE_BOT.on).map((item) => item.to)).toEqual([
      '/admin',
      '/manage-price-bot',
    ]);
    expect(staffNavFor({ role: 'organiser' }, PRICE_BOT.on).map((item) => item.to)).toEqual([
      '/banner',
    ]);
    expect(staffNavFor({ role: 'admin' }, { priceBotAdmin: false }).map((i) => i.to)).toEqual([
      '/admin',
    ]);
  });

  it('both bots set up: an admin gets both items, an organiser only Manage events', () => {
    const both = { botAdmin: true, priceBotAdmin: true };
    expect(staffNavFor({ role: 'admin' }, both).map((item) => item.to)).toEqual([
      '/admin',
      '/manage-events',
      '/manage-price-bot',
    ]);
    expect(staffNavFor({ role: 'organiser' }, both).map((item) => item.to)).toEqual([
      '/banner',
      '/manage-events',
    ]);
  });

  it('an organiser sees Manage events while the server is set up for it', async () => {
    mockApi(withFeatures(OLGA, EVENTS.on));
    await renderApp('/games');
    await screen.findByRole('link', { name: 'Site banner' });
    expect(manageLink(EVENTS.label)).toHaveAttribute('href', '/manage-events');
  });

  it('a server without the feature: no Manage events, even for an admin', async () => {
    mockApi(ADA);
    await renderApp('/games');
    await screen.findByRole('link', { name: 'Admin' });
    expect(manageLink(EVENTS.label)).toBeNull();
  });

  it('members and guests never see Manage events, even when it is set up', async () => {
    for (const session of [MIA, GUEST]) {
      mockApi(withFeatures(session, EVENTS.on));
      const view = await renderApp('/games');
      await screen.findByRole('heading', { level: 1 });
      expect(manageLink(EVENTS.label)).toBeNull();
      view.unmount();
    }
  });

  it('an admin sees Manage price bot in the sidebar; an organiser does not', async () => {
    mockApi(withFeatures(ADA, PRICE_BOT.on));
    const view = await renderApp('/games');
    await screen.findByRole('link', { name: 'Admin' });
    expect(manageLink(PRICE_BOT.label)).toHaveAttribute('href', '/manage-price-bot');
    view.unmount();
    mockApi(withFeatures(OLGA, PRICE_BOT.on));
    await renderApp('/games');
    await screen.findByRole('link', { name: 'Site banner' });
    expect(manageLink(PRICE_BOT.label)).toBeNull();
  });
});

describe.each([EVENTS, PRICE_BOT])('the page $path', (bot) => {
  const frameSrc = `${bot.admin}/admin?theme=light`;

  it('shows the bot admin page in a same-origin frame when it answers', async () => {
    const calls = mockApi({ ...withFeatures(signedIn(bot.staff), bot.on), ...healthy(bot) });
    await renderApp(bot.path);
    const frame = await screen.findByTitle(bot.title);
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('src', frameSrc);
    expect(calls.map((c) => c.key)).toContain(bot.health);
    expect(screen.queryByText(messageOf(bot))).toBeNull();
  });

  it('says so with a Retry button when it does not answer; Retry asks again', async () => {
    const answers = { ...withFeatures(ADA, bot.on), [bot.health]: { status: 502 } };
    const calls = mockApi(answers);
    await renderApp(bot.path);
    expect(await screen.findByRole('alert')).toHaveTextContent(messageOf(bot));
    expect(screen.queryByTitle(bot.title)).toBeNull();
    answers[bot.health] = healthy(bot)[bot.health];
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTitle(bot.title)).toHaveAttribute('src', frameSrc);
    expect(calls.filter((c) => c.key === bot.health)).toHaveLength(2);
    expect(screen.queryByText(messageOf(bot))).toBeNull();
  });

  it('staff without 2FA are led to set it up; nothing is asked', async () => {
    const staff = signedIn({ ...bot.staff, twoFactorRequired: true });
    const calls = mockApi(withFeatures(staff, bot.on));
    await renderApp(bot.path);
    expect(await screen.findByRole('link', { name: 'Set it up' })).toHaveAttribute(
      'href',
      '/account#two-factor'
    );
    expect(calls.map((c) => c.key)).not.toContain(bot.health);
    expect(screen.queryByTitle(bot.title)).toBeNull();
  });

  it('a server without the feature: the page says so and asks nothing', async () => {
    const calls = mockApi(ADA);
    await renderApp(bot.path);
    expect(
      await screen.findByText(`The ${bot.name} admin page is not set up on this site.`)
    ).toBeInTheDocument();
    expect(calls.map((c) => c.key)).not.toContain(bot.health);
  });

  it('whoever may not manage it sees "Not allowed" and nothing is asked', async () => {
    const calls = mockApi({ ...withFeatures(bot.denied, bot.on), ...healthy(bot) });
    await renderApp(bot.path);
    expect(await screen.findByRole('heading', { name: 'Not allowed' })).toBeInTheDocument();
    expect(calls.map((c) => c.key)).not.toContain(bot.health);
  });
});

describe('the Manage events page only', () => {
  const HEALTHY = healthy(EVENTS);

  it('the frame address carries the site theme and follows a theme switch', async () => {
    localStorage.setItem('se.theme', 'dark');
    // The page's theme is <html data-theme> (the early script sets it from storage); with none,
    // the kit's useTheme resolves it from storage before the first paint.
    document.documentElement.removeAttribute('data-theme');
    mockApi({ ...withFeatures(OLGA, EVENTS.on), ...HEALTHY });
    await renderApp('/manage-events');
    const frame = await screen.findByTitle(EVENTS.title);
    expect(frame).toHaveAttribute('src', '/bot-admin/admin?theme=dark');
    // The sidebar has the toggle twice (bar and menu panel); either one switches.
    fireEvent.click(screen.getAllByRole('button', { name: 'Switch to light theme' })[0]);
    // The frame follows <html data-theme> (an observer), so a moment later.
    await waitFor(() =>
      expect(screen.getByTitle(EVENTS.title)).toHaveAttribute('src', '/bot-admin/admin?theme=light')
    );
  });

  it('a network failure counts as no answer', async () => {
    mockApi(withFeatures(OLGA, EVENTS.on)); // the health check is not answered: fetch rejects
    await renderApp('/manage-events');
    expect(await screen.findByRole('alert')).toHaveTextContent(messageOf(EVENTS));
  });
});
