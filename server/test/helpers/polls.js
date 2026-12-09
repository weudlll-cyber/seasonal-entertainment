// ============================================================
// File:        polls.js
// Path:        server/test/helpers/polls.js
// Project:     Seasonal Entertainment
// Description: What the poll tests share (polls.test.js, pollsAnonymous.test.js): an app with the
//              stand-in call service and three accounts (an organiser, two members), a valid
//              choice poll, and the small calls that create, list, show and vote. Split out of
//              polls.test.js (decided 2026-12-09, the 400-line rule for tests).
// ============================================================

import { callApp } from './calls.js';
import { makeStaff, registerUser } from './testApp.js';

export const HOUR = 3_600_000;
export const later = (ms = HOUR) => new Date(Date.now() + ms).toISOString();
export const CHOICE = {
  question: 'Which day suits you?',
  kind: 'choice',
  options: ['Friday', 'Saturday', 'Sunday'],
  multiple: false,
  otherText: false,
  results: 'after_vote',
  anonymous: false,
  voters: 'members',
  endsAt: null,
};

// An app with the stand-in call service (calls/ helpers), for the polls started in a call.
export async function setup() {
  const { t } = callApp();
  const olga = (await makeStaff(t, 'olga', 'organiser')).agent;
  const mia = (await registerUser(t, 'mia')).agent;
  const ben = (await registerUser(t, 'ben')).agent;
  return { t, olga, mia, ben };
}
export const create = async (agent, poll) => (await agent.post('/api/polls').send(poll)).body.poll;
export const list = async (agent) => (await agent.get('/api/polls')).body;
export const shown = async (agent, id) => (await list(agent)).polls.find((p) => p.id === id);
export const vote = (agent, id, ballot) => agent.post(`/api/polls/${id}/vote`).send(ballot);
export const optionIds = (poll) => poll.options.map((o) => o.id);
