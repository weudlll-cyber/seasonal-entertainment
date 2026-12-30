// ============================================================
// File:        chatSocket.js
// Path:        server/test/helpers/chatSocket.js
// Project:     Seasonal Entertainment
// Description: Chat WebSocket test helpers: a real listening server with the seeded rooms and
//              the socket attached, and client sockets that collect every pushed event and close
//              again after the test.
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

// Opens a socket and collects every event it receives; closed resolves with the close code,
// closeReason with its reason text.
// protocols: subprotocols to offer (the embedded chat's token, embed/); headers: more request
// headers (a proxy's X-Forwarded-For).
export function connect(url, { origin = ORIGIN, cookie, protocols = [], headers = {} } = {}) {
  const ws = new WebSocket(url, protocols, {
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...headers },
  });
  const events = [];
  ws.on('message', (data) => events.push(JSON.parse(String(data))));
  const opened = new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
    ws.once('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
  });
  const closing = new Promise((resolve) =>
    ws.once('close', (code, reason) => resolve({ code, reason: String(reason) }))
  );
  const closed = closing.then((end) => end.code);
  const closeReason = closing.then((end) => end.reason);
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
  return { ws, events, opened, closed, closeReason, next, until, subscribe };
}

// Sockets opened by liveSocket in the running test file (each file has its own module).
const live = [];

// connect() that registers the socket for closeSockets(), so a test never leaks it.
export function liveSocket(url, options) {
  const socket = connect(url, options);
  live.push(socket);
  return socket;
}

// For afterEach, before the server and the database close: an open socket closes with the
// handshake (the hub hears the close, the online count), any other is dropped; resolves once all
// are closed.
export async function closeSockets() {
  const sockets = live.splice(0);
  for (const { ws } of sockets) {
    if (ws.readyState === WebSocket.OPEN) ws.close();
    else ws.terminate();
  }
  await Promise.all(sockets.map((socket) => socket.closed));
}
