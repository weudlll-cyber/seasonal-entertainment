// ============================================================
// File:        chatLimits.test.js
// Path:        server/test/chatLimits.test.js
// Project:     Seasonal Entertainment
// Description: Guards the chat WebSocket's connection limits (chat/socket.js, security check
//              2026-10-22) with their default values: a member's 6th open connection is closed
//              with TOO_MANY_CONNECTIONS while the 5 stay open, and so is a guest's 21st from
//              one address (an IPv6 guest by their /64, the kit's rateLimitKey). The address behind
//              our own proxies is the forwarded one.
// ============================================================

import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { TOO_MANY_CONNECTIONS } from '@seasonal-entertainment/shared/chatRules.js';
import { clientIp } from '../src/chat/socket.js';
import {
  closeSockets,
  cookieOf,
  listeningChat,
  liveSocket,
  stopServer,
} from './helpers/chatSocket.js';
import { registerUser } from './helpers/testApp.js';

let t;
let server;
afterEach(async () => {
  await closeSockets();
  await stopServer(server);
  t?.close();
});

// Opens `count` sockets one after the other (each counted before the next arrives).
async function openMany(url, count, options) {
  const opened = [];
  for (let i = 0; i < count; i += 1) {
    const socket = liveSocket(url, options);
    await socket.opened;
    opened.push(socket);
  }
  return opened;
}

describe('chat connection limits', () => {
  it("a member's 6th connection is closed with its own code; the 5 stay open", async () => {
    let url;
    ({ t, server, url } = await listeningChat());
    const { agent } = await registerUser(t, 'mia');
    const cookie = cookieOf(agent);
    const five = await openMany(url, 5, { cookie });
    const sixth = liveSocket(url, { cookie });
    expect(await sixth.closed).toBe(TOO_MANY_CONNECTIONS);
    expect(five.every((s) => s.ws.readyState === WebSocket.OPEN)).toBe(true);
    // Another account is not affected.
    const { agent: other } = await registerUser(t, 'tom');
    await liveSocket(url, { cookie: cookieOf(other) }).opened;
  });

  it("a guest's 21st connection from one address is closed; a member's still opens", async () => {
    let url;
    ({ t, server, url } = await listeningChat());
    const twenty = await openMany(url, 20);
    const extra = liveSocket(url);
    expect(await extra.closed).toBe(TOO_MANY_CONNECTIONS);
    expect(twenty.every((s) => s.ws.readyState === WebSocket.OPEN)).toBe(true);
    const { agent } = await registerUser(t, 'mia');
    await liveSocket(url, { cookie: cookieOf(agent) }).opened;
  });

  it('counts a guest by their IPv6 /64, not by each of its millions of addresses', async () => {
    let url;
    ({ t, server, url } = await listeningChat({ trustProxy: 1 }));
    const from = (address) => ({ headers: { 'x-forwarded-for': address } });
    const opened = [];
    for (let i = 0; i < 20; i += 1) {
      const socket = liveSocket(url, from(`2001:db8:1:2::${(i + 1).toString(16)}`));
      await socket.opened;
      opened.push(socket);
    }
    // Another address of the same /64 is the same guest; one of another /64 is not.
    expect(await liveSocket(url, from('2001:db8:1:2:ffff::9')).closed).toBe(TOO_MANY_CONNECTIONS);
    await liveSocket(url, from('2001:db8:1:3::1')).opened;
    expect(opened.every((s) => s.ws.readyState === WebSocket.OPEN)).toBe(true);
  });

  it('counts the address our own proxies forwarded, not a client-made one', () => {
    const req = (forwarded) => ({
      headers: { 'x-forwarded-for': forwarded },
      socket: { remoteAddress: '10.0.0.2' },
    });
    expect(clientIp(req('6.6.6.6, 1.2.3.4'), 1)).toBe('1.2.3.4');
    expect(clientIp(req('1.2.3.4'), 0)).toBe('10.0.0.2');
  });
});
