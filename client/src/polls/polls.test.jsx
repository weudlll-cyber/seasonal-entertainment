// ============================================================
// File:        polls.test.jsx
// Path:        client/src/polls/polls.test.jsx
// Project:     Seasonal Entertainment
// Description: The Polls page (PollsPage, PollCard, PollVote, PollResults, PollForm;
//              docs/POLLS.md): open polls before ended ones; guests see a sign-in hint and no
//              form; a member's vote sends the chosen answer, the form says when a poll is not
//              anonymous and checks the answer first; results with counts and names; organisers
//              and admins read the written answers, create polls (a warning when free text is
//              on, steps to choose) and end one early; "Show older" loads the archive's next
//              page, which a reload keeps; the list reloads on the live "polls" event; who may
//              vote ("Voting from …", team polls), the home box's dropdown vote and the
//              sidebar's dot with its spoken count.
// ============================================================

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FakeSocket, installFakeSocket } from '../test/fakeSocket.js';
import { GUEST, mockApi, signedIn } from '../test/mockApi.js';
import { renderApp } from '../test/renderApp.jsx';

installFakeSocket();

const base = {
  kind: 'choice',
  multiple: false,
  otherText: false,
  results: 'after_vote',
  anonymous: false,
  voters: 'members',
  steps: [],
  mayVote: true,
  resultsWhen: 'after_vote',
  endsAt: null,
  endedAt: null,
  createdBy: 'olga',
  createdAt: '2026-11-10T18:00:00Z',
  options: [
    { id: 1, label: 'Friday' },
    { id: 2, label: 'Saturday' },
  ],
};
const OPEN = { ...base, id: 7, question: 'Which day?', open: true, votes: 0, voted: false };
const ENDED = {
  ...base,
  id: 3,
  question: 'Best game?',
  open: false,
  endedAt: '2026-11-01T18:00:00Z',
  votes: 3,
  voted: false,
  canVote: false,
  myVote: null,
  results: {
    options: [
      { id: 1, count: 2, voters: ['ben', 'mia'] },
      { id: 2, count: 1, voters: ['kim'] },
    ],
    textCount: 0,
  },
};
const listed = (polls, extra = {}) => ({
  'GET /polls': { body: { ok: true, canManage: false, canDelete: false, polls, ...extra } },
});
const member = signedIn({ username: 'mia', role: 'member' });

describe('the Polls page', () => {
  it('shows open polls first, then ended ones with their results; guests get a hint', async () => {
    mockApi({ ...GUEST, ...listed([{ ...OPEN, canVote: false, results: null }, ENDED]) });
    await renderApp('/polls');
    const open = await screen.findByRole('list', { name: 'Open polls' });
    expect(within(open).getByRole('heading', { name: 'Which day?' })).toBeInTheDocument();
    expect(within(open).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(within(open).queryByRole('button', { name: 'Vote' })).toBeNull();
    const ended = screen.getByRole('list', { name: 'Ended polls' });
    const results = within(ended).getByRole('group', { name: 'Results: Best game?' });
    expect(results).toHaveTextContent('Friday: 2 (67 %)');
    expect(results).toHaveTextContent('ben, mia');
  });

  it('a member votes; the form names the poll as not anonymous and checks first', async () => {
    const calls = mockApi({
      ...member,
      ...listed([{ ...OPEN, canVote: true, results: null, myVote: null }]),
      'POST /polls/7/vote': { body: { ok: true } },
    });
    await renderApp('/polls');
    const form = await screen.findByRole('form', { name: 'Vote: Which day?' });
    expect(form).toHaveTextContent(
      'This poll is not anonymous – your name will be shown to signed-in members.'
    );
    fireEvent.click(within(form).getByRole('button', { name: 'Vote' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('Please choose an answer.');
    fireEvent.click(within(form).getByRole('radio', { name: 'Saturday' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Vote' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key === 'POST /polls/7/vote')?.body).toEqual({
        options: [2],
        text: '',
      })
    );
  });

  it('organisers read the written answers and end a poll early', async () => {
    const calls = mockApi({
      ...signedIn({ username: 'olga', role: 'organiser' }),
      ...listed(
        [
          {
            ...OPEN,
            kind: 'text',
            options: [],
            votes: 1,
            canVote: false,
            myVote: null,
            results: { options: [], textCount: 1, texts: [{ text: 'Sunday please', by: 'mia' }] },
          },
        ],
        { canManage: true }
      ),
      'POST /polls/7/end': { body: { ok: true } },
    });
    await renderApp('/polls');
    const texts = await screen.findByRole('list', { name: 'Written answers' });
    expect(texts).toHaveTextContent('Sunday please – mia');
    fireEvent.click(screen.getByRole('button', { name: 'End now' }));
    expect(calls.some((c) => c.key === 'POST /polls/7/end')).toBe(false);
    const ask = screen.getByRole('group', { name: /End this poll now/ });
    fireEvent.click(within(ask).getByRole('button', { name: 'End now' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'POST /polls/7/end')).toBe(true));
  });

  it('organisers create a poll; free text brings the hand-evaluation warning', async () => {
    const calls = mockApi({
      ...signedIn({ username: 'olga', role: 'organiser' }),
      ...listed([], { canManage: true }),
      'POST /polls': { status: 201, body: { ok: true } },
    });
    await renderApp('/polls');
    fireEvent.click(await screen.findByRole('button', { name: 'New poll' }));
    const form = screen.getByRole('form', { name: 'New poll' });
    fireEvent.change(within(form).getByLabelText('Question'), { target: { value: 'Pizza?' } });
    fireEvent.change(within(form).getByLabelText('Answer 1'), { target: { value: 'Yes' } });
    fireEvent.change(within(form).getByLabelText('Answer 2'), { target: { value: 'No' } });
    expect(within(form).queryByRole('status')).toBeNull();
    fireEvent.click(within(form).getByRole('checkbox', { name: /Other answer/ }));
    expect(within(form).getByRole('status')).toHaveTextContent('evaluated by hand');
    fireEvent.click(within(form).getByRole('button', { name: 'Create poll' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key === 'POST /polls')?.body).toEqual({
        question: 'Pizza?',
        kind: 'choice',
        options: ['Yes', 'No'],
        multiple: false,
        otherText: true,
        results: 'after_vote',
        anonymous: false,
        voters: 'members',
        steps: [],
        endsAt: null,
      })
    );
  });

  it('"Show older" loads the next page of ended polls; a reload keeps it', async () => {
    const open = { ...OPEN, canVote: false, results: null };
    const older = { ...ENDED, id: 2, question: 'Best snack?' };
    const calls = mockApi({
      ...member,
      ...listed([open, ENDED], { next: 2 }),
      'GET /polls?from=2': {
        body: {
          ok: true,
          canManage: false,
          canDelete: false,
          polls: [open, ENDED, older],
          next: null,
        },
      },
    });
    await renderApp('/polls');
    const ended = await screen.findByRole('list', { name: 'Ended polls' });
    expect(within(ended).queryByRole('heading', { name: 'Best snack?' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show older' }));
    expect(await within(ended).findByRole('heading', { name: 'Best snack?' })).toBeInTheDocument();
    expect(within(ended).getByRole('heading', { name: 'Best game?' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Open polls' })).toHaveTextContent('Which day?');
    // Nothing older left: no button.
    expect(screen.queryByRole('button', { name: 'Show older' })).toBeNull();

    // The live event reloads what the page holds, not the first page alone.
    const first = calls.filter((c) => c.key === 'GET /polls').length;
    await waitFor(() => expect(FakeSocket.all.at(-1)?.readyState).toBe(1));
    FakeSocket.all.at(-1).push({ type: 'polls' });
    await waitFor(() => expect(calls.filter((c) => c.key === 'GET /polls?from=2').length).toBe(2));
    expect(calls.filter((c) => c.key === 'GET /polls').length).toBe(first);
  });

  it('reloads on the live "polls" event', async () => {
    const calls = mockApi({ ...member, ...listed([]) });
    await renderApp('/polls');
    await screen.findByText('No open poll at the moment.');
    const before = calls.filter((c) => c.key === 'GET /polls').length;
    await waitFor(() => expect(FakeSocket.all.at(-1)?.readyState).toBe(1));
    FakeSocket.all.at(-1).push({ type: 'polls' });
    await waitFor(() =>
      expect(calls.filter((c) => c.key === 'GET /polls').length).toBeGreaterThan(before)
    );
  });
});

describe('who may vote, the home box, the sidebar dot', () => {
  it('a member without the step sees "Voting from …"; a team poll says so', async () => {
    mockApi({
      ...member,
      ...listed([
        {
          ...OPEN,
          voters: 'steps',
          steps: ['Golden', 'Farmer Silver'],
          mayVote: false,
          canVote: false,
          results: null,
        },
        {
          ...OPEN,
          id: 8,
          question: 'Team only?',
          voters: 'team',
          steps: [],
          mayVote: true,
          canVote: false,
          results: null,
        },
      ]),
    });
    await renderApp('/polls');
    const open = await screen.findByRole('list', { name: 'Open polls' });
    expect(open).toHaveTextContent('Voting from Golden or Farmer Silver.');
    expect(open).toHaveTextContent('Organisers and admins only');
  });

  it('the create form limits a poll to Discord steps', async () => {
    const calls = mockApi({
      ...signedIn({ username: 'olga', role: 'organiser' }),
      ...listed([], {
        canManage: true,
        steps: [
          { id: 4, ladder: 'holder', name: 'Golden' },
          { id: 12, ladder: 'farmer', name: 'Farmer Silver' },
        ],
      }),
      'POST /polls': { status: 201, body: { ok: true } },
    });
    await renderApp('/polls');
    fireEvent.click(await screen.findByRole('button', { name: 'New poll' }));
    const form = screen.getByRole('form', { name: 'New poll' });
    fireEvent.change(within(form).getByLabelText('Question'), { target: { value: 'Whales?' } });
    fireEvent.change(within(form).getByLabelText('Answer 1'), { target: { value: 'Yes' } });
    fireEvent.change(within(form).getByLabelText('Answer 2'), { target: { value: 'No' } });
    fireEvent.click(within(form).getByRole('radio', { name: /Members with a Discord step/ }));
    fireEvent.click(within(form).getByRole('button', { name: 'Create poll' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'Please choose at least one Discord step.'
    );
    fireEvent.click(within(form).getByRole('checkbox', { name: 'Farmer Silver' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Create poll' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key === 'POST /polls')?.body).toMatchObject({
        voters: 'steps',
        steps: [12],
      })
    );
  });

  it('the home box votes with its dropdown; the sidebar dot counts open polls to vote in', async () => {
    const newest = { ...OPEN, mayVote: true, canVote: true, results: null };
    const calls = mockApi({
      ...member,
      'GET /polls/summary': { body: { ok: true, unvoted: 2, newest } },
      'POST /polls/7/vote': { body: { ok: true } },
    });
    await renderApp('/');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(
      await within(nav).findByRole('link', { name: 'Polls: 2 open polls to vote in' })
    ).toHaveAttribute('href', '/polls');
    const box = await screen.findByRole('region', { name: 'Poll: Which day?' });
    expect(box).toHaveTextContent('Not anonymous: signed-in members see your name.');
    fireEvent.change(within(box).getByRole('combobox', { name: 'Your answer' }), {
      target: { value: '2' },
    });
    fireEvent.click(within(box).getByRole('button', { name: 'Vote' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key === 'POST /polls/7/vote')?.body).toEqual({
        options: [2],
        text: '',
      })
    );
  });
});

describe('the results rule and changing a vote', () => {
  it('voters read the rule; an anonymous vote after-the-end poll can be changed', async () => {
    mockApi({
      ...member,
      ...listed([
        {
          ...OPEN,
          resultsWhen: 'after_end',
          anonymous: true,
          voted: true,
          canVote: true,
          myVote: null,
          results: null,
        },
      ]),
    });
    await renderApp('/polls');
    const open = await screen.findByRole('list', { name: 'Open polls' });
    expect(open).toHaveTextContent('Results after the poll ends.');
    expect(open).toHaveTextContent('your earlier answers are not shown');
    expect(within(open).getByRole('button', { name: 'Change vote' })).toBeInTheDocument();
  });

  it('after the vote, "Results after you vote" is no longer announced', async () => {
    const voted = { ...OPEN, voted: true, canVote: false, votes: 3, results: ENDED.results };
    mockApi({ ...member, ...listed([voted]) });
    await renderApp('/polls');
    const open = await screen.findByRole('list', { name: 'Open polls' });
    expect(within(open).getByText('You voted.')).toBeInTheDocument();
    expect(open).not.toHaveTextContent('Results after you vote');
  });

  it('organisers read that they see live results', async () => {
    mockApi({
      ...signedIn({ username: 'olga', role: 'organiser' }),
      ...listed([{ ...OPEN, canVote: false, results: null }], { canManage: true }),
    });
    await renderApp('/polls');
    expect(await screen.findByText(/^You see live results\./)).toHaveTextContent(
      'Members: results after their vote.'
    );
  });
});
