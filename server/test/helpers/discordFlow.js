// ============================================================
// File:        discordFlow.js
// Path:        server/test/helpers/discordFlow.js
// Project:     Seasonal Entertainment
// Description: Test helpers for the Discord login against the pretend Discord (fakeDiscord.js): the
//              start, the member's approval and the callback in one call, and the sign-up that
//              follows a first login.
// ============================================================

import { expect } from 'vitest';
import { proveForLink } from './accountKeys.js';

// The Discord user most tests sign in as.
export const DISCORD_ID = '906644507628535809';

// /start, Discord's approval, and the callback: returns the callback's answer. A link
// (intent=link) is first proven with the account's password.
export async function discordFlow(agent, discord, discordId, query = 'intent=login') {
  if (query.includes('intent=link')) await proveForLink(agent);
  const start = await agent.get(`/api/auth/discord/start?${query}`);
  expect(start.status).toBe(302);
  return agent.get(discord.approve(start.headers.location, discordId));
}

// A first login that is held, then the registration: returns the new account's id.
export async function signUpWithDiscord(
  agent,
  discord,
  discordId = DISCORD_ID,
  username = 'weudlll'
) {
  const back = await discordFlow(agent, discord, discordId);
  expect(back.headers.location).toMatch(/^\/register\/discord/);
  const res = await agent.post('/api/auth/discord/register').send({ username, ageConfirmed: true });
  expect(res.status).toBe(201);
  return res.body.userId;
}
