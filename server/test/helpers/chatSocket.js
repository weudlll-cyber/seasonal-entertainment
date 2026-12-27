// ============================================================
// File:        chatSocket.js
// Path:        server/test/helpers/chatSocket.js
// Project:     Seasonal Entertainment
// Description: Chat WebSocket test helpers: a real listening server with the seeded rooms and
//              the socket attached, and a client socket that collects every pushed event.
// ============================================================

import { WebSocket } from 'ws';
import { CHAT_SOCKET_PATH } from '../../src/chat/socket.js';
import { chatApp } from './chat.js';
import { ORIGIN } from './testApp.js';

// Returns the test app, its server (close it after the test) and the socket URL. options: the
// app's (makeTestApp), e.g. a stand-in call service.
export async function listeningChat(overrides, options) {
  const t = chatApp(overrides, options);
  const server = t.app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.app.locals.chat.attach(server);
  return { t, server, url: `ws://127.0.0.1:${server.address().port}${CHAT_SOCKET_PATH}` };
}

export const stopServer = (server) =>
  new Promise((resolve) => (server ? server.close(resolve) : resolve()));

// The session cookie of a supertest agent, for opening a socket as that account.
export const cookieOf = (agent) =>
  agent.jar
    .getCookies({ domain: '127.0.0.1', path: '/', secure: false, script: false })
    .map((c) => c.toValueString())
    .join('; ');

// Opens a socket and collects every event it receives; closed resolves with the close code.
// protocols: subprotocols to offer (the embedded chat's token, embed/).
export function connect(url, { origin = ORIGIN, cookie, protocols = [] } = {}) {
  const ws = new WebSocket(url, protocols, {
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }) },
  });
  const events = [];
  ws.on('message', (data) => events.push(JSON.parse(String(data))));
  const opened = new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
    ws.once('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
  });
  const closed = new Promise((resolve) => ws.once('close', (code) => resolve(code)));
  // Resolves with the first event (already received or still to come) that `matches`. The
  // proof that nothing else was pushed: wait for a "witness" event sent after the action in
  // question; a socket gets its pushes in order, so anything earlier is in `events` by then.
  const until = (matches) =>
    new Promise((resolve) => {
      const check = () => {
        const found = events.find(matches);
        return found ? resolve(found) : setTimeout(check, 10);
      };
      check();
    });
  const next = (type) => until((e) => e.type === type);
  const subscribe = async (room) => {
    ws.send(JSON.stringify({ type: 'subscribe', room }));
    return Promise.race([next('subscribed'), next('error')]);
  };
  return { ws, events, opened, closed, next, until, subscribe };
}
