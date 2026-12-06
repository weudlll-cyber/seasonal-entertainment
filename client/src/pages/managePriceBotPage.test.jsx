// ============================================================
// File:        managePriceBotPage.test.jsx
// Path:        client/src/pages/managePriceBotPage.test.jsx
// Project:     Seasonal Entertainment
// Description: Manage price bot (/manage-price-bot, ManagePriceBotPage.jsx) and its sidebar item:
//              the item only for admins (organisers do not get it, decided 2026-12-06) and only
//              while the server is set up for it (features.priceBotAdmin), independent of the
//              event bot's item; the page asks /price-bot-admin/health and shows the bot's page
//              in a same-origin frame when it answers, the message and Retry when not; an admin
//              without 2FA is led to set it up; a server without the feature asks nothing;
//              organisers and members see "Not allowed".
// ============================================================

import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { staffNavFor } from '../app/navigation.js';
import { mockApi, signedIn, withFeatures } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';

const ON = { priceBotAdmin: true };
const OLGA = signedIn({ username: 'olga', role: 'organiser' });
const ADA = signedIn({ username: 'ada', role: 'admin' });
const HEALTH = 'GET /price-bot-admin/health';
const HEALTHY = { [HEALTH]: { body: { ok: true } } };
const MESSAGE = "The price bot's admin page does not answer right now.";

beforeEach(() => localStorage.clear());

const manageLink = () =>
  within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('link', {
    name: 'Manage price bot',
  });

describe('the sidebar item', () => {
  it('admins get it while it is set up, organisers never', () => {
    expect(staffNavFor({ role: 'admin' }, ON).map((item) => item.to)).toEqual([
      '/admin',
      '/manage-price-bot',
    ]);
    expect(staffNavFor({ role: 'organiser' }, ON).map((item) => item.to)).toEqual(['/banner']);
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

  it('an admin sees it in the sidebar; an organiser does not', async () => {
    mockApi(withFeatures(ADA, ON));
    const view = await renderApp('/games');
    await screen.findByRole('link', { name: 'Admin' });
    expect(manageLink()).toHaveAttribute('href', '/manage-price-bot');
    view.unmount();
    mockApi(withFeatures(OLGA, ON));
    await renderApp('/games');
    await screen.findByRole('link', { name: 'Site banner' });
    expect(manageLink()).toBeNull();
  });
});

describe('the page', () => {
  it('shows the price bot page in a same-origin frame when it answers', async () => {
    const calls = mockApi({ ...withFeatures(ADA, ON), ...HEALTHY });
    await renderApp('/manage-price-bot');
    const frame = await screen.findByTitle('Price bot admin');
    expect(frame).toHaveAttribute('src', '/price-bot-admin/admin?theme=light');
    expect(calls.map((c) => c.key)).toContain(HEALTH);
  });

  it('says so with a Retry button when it does not answer; Retry asks again', async () => {
    const answers = { ...withFeatures(ADA, ON), [HEALTH]: { status: 502 } };
    const calls = mockApi(answers);
    await renderApp('/manage-price-bot');
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGE);
    answers[HEALTH] = HEALTHY[HEALTH];
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTitle('Price bot admin')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === HEALTH)).toHaveLength(2);
  });

  it('an admin without 2FA is led to set it up; nothing is asked', async () => {
    const ada = signedIn({ username: 'ada', role: 'admin', twoFactorRequired: true });
    const calls = mockApi(withFeatures(ada, ON));
    await renderApp('/manage-price-bot');
    expect(await screen.findByRole('link', { name: 'Set it up' })).toHaveAttribute(
      'href',
      '/account#two-factor'
    );
    expect(calls.map((c) => c.key)).not.toContain(HEALTH);
  });

  it('a server without the feature: the page says so and asks nothing', async () => {
    const calls = mockApi(ADA);
    await renderApp('/manage-price-bot');
    expect(
      await screen.findByText("The price bot's admin page is not set up on this site.")
    ).toBeInTheDocument();
    expect(calls.map((c) => c.key)).not.toContain(HEALTH);
  });

  it('an organiser sees "Not allowed" and nothing is asked', async () => {
    const calls = mockApi({ ...withFeatures(OLGA, ON), ...HEALTHY });
    await renderApp('/manage-price-bot');
    expect(await screen.findByRole('heading', { name: 'Not allowed' })).toBeInTheDocument();
    expect(calls.map((c) => c.key)).not.toContain(HEALTH);
  });
});
