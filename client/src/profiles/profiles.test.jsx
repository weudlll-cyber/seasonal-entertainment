// ============================================================
// File:        profiles.test.jsx
// Path:        client/src/profiles/profiles.test.jsx
// Project:     Seasonal Entertainment
// Description: Member profiles in the client (docs/AUTH.md, "Member profiles"): a guest at
//              /members/<name> gets the sign-in page; a member sees the name, the role, "Member
//              since" as a date in their own time zone and About me as plain text (a web address
//              in it never becomes a link); the player figure as a decorative bust, smaller
//              beside a picture or in its place without one; "Send message" opens the direct
//              conversation, not on one's own profile nor where they cannot receive one; an
//              unknown name says so; an admin clears About me and the picture (asked first); the
//              account page's Profile section refuses 301 characters before asking the server,
//              saves About me and uploads a picture. ("View profile" in a chat name's menu:
//              chatFavourites.test.jsx.)
// ============================================================

import { fireEvent, screen, within } from '@testing-library/react';
import { figureCode, figureSvg, randomFigure } from '@seasonal/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDate } from '../app/dates.js';
import { onDirectRequest } from '../chat/index.js';
import { installFakeSocket } from '../test/fakeSocket.js';
import { GUEST, mockApi, signedIn } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';

const ZOE_FIGURE = randomFigure('zoe chose this');
const drawn = (spec) =>
  `data:image/svg+xml,${encodeURIComponent(figureSvg(spec, { view: 'bust' }))}`;

const ZOE = {
  id: 8,
  username: 'zoe',
  role: 'organiser',
  memberSince: '2026-03-04T23:30:00.000Z',
  about: 'Racing since season one. See https://example.org/zoe',
  picture: {
    full: '/api/members/zoe/picture/full?v=1',
    thumb: '/api/members/zoe/picture/thumb?v=1',
  },
  figure: figureCode(ZOE_FIGURE),
  steps: [],
  canReceive: true,
  own: false,
};

installFakeSocket();
afterEach(() => vi.unstubAllGlobals());

// mia (role) looking at a profile; answers: more API answers.
function asMember(profile, { role = 'member', answers = {} } = {}) {
  return mockApi({
    ...signedIn({ id: 1, username: 'mia', role }),
    [`GET /members/${profile.username}`]: { body: { ok: true, profile } },
    ...answers,
  });
}

describe('the profile page', () => {
  it('a guest gets the sign-in page', async () => {
    mockApi(GUEST);
    renderApp('/members/zoe');
    expect(await screen.findByRole('heading', { name: 'Login' })).toBeInTheDocument();
  });

  it('shows name, role, member since in the viewer zone and About me as plain text', async () => {
    asMember(ZOE);
    renderApp('/members/zoe');
    expect(await screen.findByRole('heading', { name: 'zoe', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Organiser')).toBeInTheDocument();
    expect(screen.getByText(`Member since ${formatDate(ZOE.memberSince)}`)).toBeInTheDocument();
    const about = screen.getByText(ZOE.about);
    expect(about.tagName).toBe('P');
    expect(within(about).queryByRole('link')).toBeNull();
    expect(screen.getByRole('img', { name: 'Profile picture of zoe' })).toHaveAttribute(
      'src',
      ZOE.picture.full
    );
    // A member cannot moderate.
    expect(screen.queryByRole('button', { name: 'Clear About me' })).toBeNull();
  });

  it('the player figure: a smaller bust beside the picture, decorative', async () => {
    asMember(ZOE);
    renderApp('/members/zoe');
    await screen.findByRole('heading', { name: 'zoe', level: 1 });
    // The picture as before, the figure beside it.
    expect(screen.getByRole('img', { name: 'Profile picture of zoe' })).toHaveClass(
      'member-profile__picture'
    );
    const bust = document.querySelector('.member-profile__head img.member-profile__figure');
    expect(bust).toHaveAttribute('src', drawn(ZOE_FIGURE));
    expect(bust).toHaveAttribute('aria-hidden', 'true');
    expect(bust).toHaveClass('member-profile__figure--beside');
    expect(bust.style.height).toBe('3.5rem');
  });

  it('without a picture the figure in its place, the size of the old letter circle', async () => {
    asMember({ ...ZOE, picture: null });
    renderApp('/members/zoe');
    await screen.findByRole('heading', { name: 'zoe', level: 1 });
    expect(screen.queryByRole('img', { name: 'Profile picture of zoe' })).toBeNull();
    const head = document.querySelector('.member-profile__head');
    expect(head).not.toHaveTextContent(/^Z/); // no letter
    const bust = head.querySelector('img.member-profile__figure');
    expect(bust).toHaveAttribute('src', drawn(ZOE_FIGURE));
    expect(bust).not.toHaveClass('member-profile__figure--beside');
    expect(bust.style.height).toBe('7rem');
  });

  it('"Send message" opens the direct conversation', async () => {
    const requested = [];
    const stop = onDirectRequest((partner) => requested.push(partner));
    asMember(ZOE);
    renderApp('/members/zoe');
    fireEvent.click(await screen.findByRole('button', { name: 'Send message' }));
    expect(requested).toEqual([{ id: 8, username: 'zoe' }]);
    stop();
  });

  it('no "Send message" on one own profile or where none can be received', async () => {
    asMember({ ...ZOE, canReceive: false });
    renderApp('/members/zoe');
    await screen.findByRole('heading', { name: 'zoe', level: 1 });
    expect(screen.queryByRole('button', { name: 'Send message' })).toBeNull();
  });

  it('on one own profile: a link to edit it, no "Send message"', async () => {
    asMember({ ...ZOE, username: 'mia', id: 1, own: true });
    renderApp('/members/mia');
    expect(await screen.findByRole('link', { name: 'Edit my profile' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send message' })).toBeNull();
  });

  it('an unknown name says so', async () => {
    mockApi({
      ...signedIn({ username: 'mia', role: 'member' }),
      'GET /members/nobody': {
        status: 404,
        body: { ok: false, error: 'not_found', message: 'No such member.' },
      },
    });
    renderApp('/members/nobody');
    expect(await screen.findByRole('heading', { name: 'Member not found' })).toBeInTheDocument();
  });

  it('an admin clears About me and the picture, asked first', async () => {
    const calls = asMember(ZOE, {
      role: 'admin',
      answers: {
        'DELETE /admin/users/8/about': { body: { ok: true } },
        'DELETE /admin/users/8/picture': { body: { ok: true } },
      },
    });
    renderApp('/members/zoe');
    fireEvent.click(await screen.findByRole('button', { name: 'Clear About me' }));
    expect(calls.some((c) => c.key === 'DELETE /admin/users/8/about')).toBe(false);
    const askAbout = screen.getByRole('group', { name: 'Clear the About me of zoe?' });
    fireEvent.click(within(askAbout).getByRole('button', { name: 'Clear' }));
    await vi.waitFor(() =>
      expect(calls.some((c) => c.key === 'DELETE /admin/users/8/about')).toBe(true)
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Remove picture' }));
    expect(calls.some((c) => c.key === 'DELETE /admin/users/8/picture')).toBe(false);
    const askPicture = screen.getByRole('group', { name: 'Remove the picture of zoe?' });
    fireEvent.click(within(askPicture).getByRole('button', { name: 'Remove' }));
    await vi.waitFor(() =>
      expect(calls.some((c) => c.key === 'DELETE /admin/users/8/picture')).toBe(true)
    );
  });
});

describe("the account page's Profile section", () => {
  it('refuses 301 characters before asking the server; saves About me', async () => {
    const calls = mockApi({
      ...signedIn({ username: 'mia', role: 'member' }),
      'PUT /profile/about': { body: { ok: true } },
    });
    renderApp('/account#profile');
    const field = await screen.findByRole('textbox', { name: /About me/ });
    fireEvent.change(field, { target: { value: 'a'.repeat(301) } });
    expect(screen.getByText(/301 \/ 300 characters/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save About me' }));
    expect(await screen.findByText('About me can be at most 300 characters.')).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'PUT /profile/about')).toBe(false);

    fireEvent.change(field, { target: { value: 'Hello from Vienna' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save About me' }));
    await vi.waitFor(() =>
      expect(calls.find((c) => c.key === 'PUT /profile/about')?.body).toEqual({
        about: 'Hello from Vienna',
      })
    );
  });

  it('uploads a chosen picture', async () => {
    const calls = mockApi({
      ...signedIn({ username: 'mia', role: 'member' }),
      'POST /profile/picture?': { status: 201, body: { ok: true } },
    });
    renderApp('/account#profile');
    const input = await screen.findByLabelText('Profile picture file');
    const file = new File(['png'], 'me.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await vi.waitFor(() =>
      expect(calls.some((c) => c.key === 'POST /profile/picture?')).toBe(true)
    );
  });
});
