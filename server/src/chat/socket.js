// ============================================================
// File:        socket.js
// Path:        server/src/chat/socket.js
// Project:     Seasonal Entertainment
// Description: The chat WebSocket endpoint (/ws/chat), push only: clients subscribe to rooms
//              they may read; the hub (hub.js) pushes new and hidden messages. Everything that
//              changes data goes through the HTTP API (CSRF, access, validation, audit apply
//              there). The upgrade is refused unless the Origin is this site (cross-site
//              WebSocket hijacking), and it reuses the session middleware to know who connects;
//              what that session may read, the hub decides on every subscribe and push. The
//              chat embedded on an approved foreign site has no cookie there: it offers the
//              subprotocols "se-chat" and "se-embed.<token>" (embed/tokens.js), and the socket
//              then acts for the token's member, closed as soon as the token stops working.
//              Connection limits (security check 2026-10-22; site settings since 2026-10-23):
//              at most `chat.maxConnectionsPerMember` open sockets per member account (cookie
//              and embed together), at most `chat.maxGuestConnectionsPerIp` per address for
//              guests (an IPv6 address by its /64, the kit's rateLimitKey); one more is accepted and
//              closed at once with TOO_MANY_CONNECTIONS (the close reason is the limit), which
//              the client shows and does not retry in a loop (client/src/chat/connection.js). A frame above MAX_FRAME_BYTES (4096) or any
//              other socket error closes that socket only (it is logged, without the frame); so
//              does a socket that sends more than 30 messages in a minute.
// ============================================================

import { TOO_MANY_CONNECTIONS } from '@seasonal-entertainment/shared/chatRules.js';
import { rateLimitKey } from '@seasonal/kit/server';
import { WebSocketServer } from 'ws';
import { findActiveToken } from '../embed/tokens.js';
import { selfOrigin } from '../http/csrf.js';
import { sessionUser } from '../http/session.js';
import { getSetting } from '../settings/store.js';
import { findRoomBySlug } from './store.js';
import { MINUTE_MS } from '@seasonal-entertainment/shared/time.js';

export const CHAT_SOCKET_PATH = '/ws/chat';
const CHAT_PROTOCOL = 'se-chat';
const EMBED_PROTOCOL_PREFIX = 'se-embed.';
const MAX_FRAME_BYTES = 4096;

// The client's address as Express's req.ip sees it with "trust proxy" set to a hop count: the
// last `trustProxy` X-Forwarded-For entries were added by our own proxies.
export function clientIp(req, trustProxy) {
  const forwarded = (req.headers['x-forwarded-for'] ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const chain = [...forwarded, req.socket.remoteAddress];
  return chain[Math.max(0, chain.length - 1 - trustProxy)];
}

// The embed token offered as a subprotocol, or undefined when none is.
function embedTokenOf(req) {
  const offered = (req.headers['sec-websocket-protocol'] ?? '').split(',').map((p) => p.trim());
  return offered
    .find((p) => p.startsWith(EMBED_PROTOCOL_PREFIX))
    ?.slice(EMBED_PROTOCOL_PREFIX.length);
}

// The same rule as the CSRF guard: the full origin (scheme, host and port) must be this
// site's. Browsers always send Origin on a WebSocket upgrade, so a missing one is refused.
const originAllowed = (req, config) => req.headers.origin === selfOrigin(req, config);

// Subscribing to rooms: the only thing a client says on the socket. A page subscribes once per
// room it shows (and again after a reconnect, on a new socket), so a socket that sends more than
// MESSAGES_PER_MINUTE messages in a minute is not a page: it is closed (1008, policy).
const MESSAGES_PER_MINUTE = 30;
const POLICY_VIOLATION = 1008;

function serve(ws, { hub, db }) {
  let windowStart = Date.now();
  let sent = 0;
  ws.on('message', (data) => {
    const now = Date.now();
    if (now - windowStart >= MINUTE_MS) {
      windowStart = now;
      sent = 0;
    }
    if (++sent > MESSAGES_PER_MINUTE) return ws.close(POLICY_VIOLATION, 'too many messages');
    let request;
    try {
      request = JSON.parse(String(data));
    } catch {
      return;
    }
    if (request?.type !== 'subscribe' || typeof request.room !== 'string') return;
    const room = findRoomBySlug(db, request.room);
    if (!room || !hub.subscribe(ws, room)) {
      return ws.send(JSON.stringify({ type: 'error', error: 'not_allowed' }));
    }
    ws.send(JSON.stringify({ type: 'subscribed', room: room.slug }));
  });
  // Without a listener an 'error' event (an oversized or malformed frame) would be thrown and
  // end the whole server. The library already closes such a socket (1009 for a frame above
  // maxPayload); this logs the message only (never the frame) and closes any other still open.
  ws.on('error', (error) => {
    console.error(`[chat] socket closed after an error: ${error.message}`);
    if (ws.readyState === ws.OPEN) ws.close();
  });
  ws.on('close', () => hub.remove(ws));
}

// Called through the chat handle (mount.js): attach(server).
export function attachChatSocket(server, { hub, sessionParser, db, config, embedOrigins }) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_FRAME_BYTES,
    // A client that names protocols (the embed) gets "se-chat" back; others name none.
    handleProtocols: (protocols) => (protocols.has(CHAT_PROTOCOL) ? CHAT_PROTOCOL : false),
  });
  const refuse = (socket, status) => {
    socket.write(`HTTP/1.1 ${status}\r\n\r\n`);
    socket.destroy();
  };
  // Accepted, then closed with its own code when the limit is reached: a refused upgrade
  // would look like a network error to the browser, which could not tell it apart.
  const accept = (req, socket, head, owner, sessionId, data) =>
    wss.handleUpgrade(req, socket, head, (ws) => {
      // The limits are site settings, read at each new connection.
      const limit = getSetting(
        db,
        owner.userId !== undefined
          ? 'chat.maxConnectionsPerMember'
          : 'chat.maxGuestConnectionsPerIp'
      );
      // The reason is the limit itself: the page names it (client ConnectionLimitNotice.jsx).
      if (hub.countOpen(owner) >= limit) return ws.close(TOO_MANY_CONNECTIONS, String(limit));
      hub.add(ws, sessionId, data, owner.ip);
      serve(ws, { hub, db });
    });

  server.on('upgrade', (req, socket, head) => {
    if (new URL(req.url, 'http://x').pathname !== CHAT_SOCKET_PATH || !originAllowed(req, config)) {
      return refuse(socket, '403 Forbidden');
    }
    const token = embedTokenOf(req);
    if (token !== undefined) {
      const found = findActiveToken(db, embedOrigins, token);
      if (!found) return refuse(socket, '401 Unauthorized');
      // A session of its own kind: the hub's rules (epoch, lock, 2FA) apply as to a cookie.
      const data = {
        userId: found.user.id,
        sessionEpoch: found.sessionEpoch,
        embedTokenId: found.tokenId,
        embedOrigin: found.origin,
      };
      return accept(req, socket, head, { userId: found.user.id }, `embed:${found.tokenId}`, data);
    }
    // Guests are counted by the kit's rateLimitKey: an IPv6 visitor by their /64, so one customer
    // with millions of addresses is one; text that is no address shares one key.
    const ip = rateLimitKey(clientIp(req, config.trustProxy)) ?? 'unknown';
    // The normal session middleware tells who is connecting; the hub judges their rights.
    sessionParser(req, {}, () => {
      // A session whose account no longer qualifies counts as a guest's.
      const userId = sessionUser(db, req.session)?.id;
      accept(req, socket, head, { userId, ip }, req.sessionID, req.session);
    });
  });

  return wss;
}
