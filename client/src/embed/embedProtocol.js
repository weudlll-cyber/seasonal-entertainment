// ============================================================
// File:        embedProtocol.js
// Path:        client/src/embed/embedProtocol.js
// Project:     Seasonal Entertainment
// Description: The postMessage API between the embedded chat (/embed/chat in an iframe) and
//              the page that frames it (docs/EMBED.md). The embed talks only to its parent's
//              origin, and only once that origin is known to be this site itself or a site an
//              admin approved (asked of the server, which keeps the list and says what guests
//              may do there; embedAuth.js keeps both). Every message goes
//              to exactly that origin (never "*"); messages from any other origin or window
//              are ignored. Nothing secret ever goes to the host: no token, no key, no message
//              text. Embed -> host: ready, unread, resize. Host -> embed: visible, theme, view.
//              The login popup's message (LOGIN_SOURCE) goes popup -> embed, same origin only.
//              The call view inside a game (EmbedCallPage.jsx) talks the same way under its own
//              sources (callView.js: seasonal-call, seasonal-call-host).
// ============================================================

import { api } from '../api/http.js';
import { setEmbedSite } from './embedAuth.js';

export const EMBED_SOURCE = 'seasonal-chat'; // on every message the embed sends
export const HOST_SOURCE = 'seasonal-chat-host'; // required on every message the host sends
export const LOGIN_SOURCE = 'seasonal-chat-login'; // the login popup's hand-over

const framed = () => window.parent !== window;

// The framing page's origin as the browser reports it: ancestorOrigins (Chromium, Safari) or
// the referrer (Firefox); null when not framed or not known.
export function parentOrigin() {
  if (!framed()) return null;
  const ancestor = window.location.ancestorOrigins?.[0];
  if (ancestor) return ancestor;
  try {
    return new URL(document.referrer).origin;
  } catch {
    return null;
  }
}

// The origin to talk to: this site itself, or a site the server confirms; else null.
export async function verifyHost(origin) {
  if (!origin || origin === 'null') return null;
  if (origin === window.location.origin) return origin;
  const { allowed, guestsRead, guestsWrite, uploads, images } = await api(
    `/embed/check?origin=${encodeURIComponent(origin)}`
  );
  if (!allowed) return null;
  // From now on a guest's requests name the site, under its rules (embedAuth.js).
  setEmbedSite(origin, { guestsRead, guestsWrite, uploads, images });
  return origin;
}

// host: the verified origin (null: say nothing at all); source: who speaks (the chat's by
// default).
export function toHost(host, type, data = {}, source = EMBED_SOURCE) {
  if (host && framed()) window.parent.postMessage({ source, type, ...data }, host);
}

const fromHost = (host, event, hostSource) =>
  Boolean(host) &&
  framed() &&
  event.origin === host &&
  event.source === window.parent &&
  event.data?.source === hostSource;

// Calls onMessage(data) for each host message that carries hostSource (the chat host's by
// default); returns the function that stops listening.
export function onHostMessage(host, onMessage, hostSource = HOST_SOURCE) {
  const listener = (event) => {
    if (fromHost(host, event, hostSource)) onMessage(event.data);
  };
  // nosemgrep: javascript.browser.security.insufficient-postmessage-origin-validation.insufficient-postmessage-origin-validation -- the origin is checked in fromHost, above
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
