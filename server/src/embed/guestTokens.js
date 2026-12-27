// ============================================================
// File:        guestTokens.js
// Path:        server/src/embed/guestTokens.js
// Project:     Seasonal Entertainment
// Description: A guest's identity in the chat embedded on another site (docs/EMBED.md, "Guests
//              on other sites"): there the browser keeps no cookie of this site, so the guest
//              name travels as a signed token instead, kept in the frame's own storage and sent
//              in the X-Embed-Guest header. The token names the guest (id and name, as the
//              chat holds them) and the site it was given for, signed with a key derived from
//              the session secret; it is good on that site only, and for 30 days after its last
//              use (the lifetime of the chat's own guest names). It carries no rights: the
//              site's rules and the chat's guest rules decide every request.
// ============================================================

import { createHmac, timingSafeEqual } from 'node:crypto';
import { GUEST_LIFETIME_DAYS } from '@seasonal-entertainment/shared/chatRules.js';
import { DAY_MS } from '@seasonal-entertainment/shared/time.js';

export const EMBED_GUEST_HEADER = 'X-Embed-Guest';

const encode = (text) => Buffer.from(text).toString('base64url');
const decode = (part) => Buffer.from(part, 'base64url').toString();

// secret: the session secret (config.sessionSecret); its own key, so a guest token can never
// pass for anything signed with the session secret itself.
export function guestTokens(secret) {
  const key = createHmac('sha256', secret).update('embed-guest-token').digest();
  const mac = (body) => createHmac('sha256', key).update(body).digest();
  return {
    // "<id>.<name>.<origin>.<issued>.<signature>", each part base64url; issued is the time the
    // token was made, in ms. Every guest action hands back a fresh one (chat/guestIdentity.js),
    // so a token lapses after GUEST_LIFETIME_DAYS of not being used, as the chat's own guest does.
    sign({ id, name }, origin, now = Date.now()) {
      const body = [id, name, origin, String(now)].map(encode).join('.');
      return `${body}.${mac(body).toString('base64url')}`;
    },
    // { id, name } when the token is intact, was given for this site and is not older than
    // GUEST_LIFETIME_DAYS, else null.
    verify(token, origin, now = Date.now()) {
      const parts = typeof token === 'string' ? token.split('.') : [];
      if (parts.length !== 5) return null;
      const body = parts.slice(0, 4).join('.');
      const given = Buffer.from(parts[4], 'base64url');
      const expected = mac(body);
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
      const [id, name, site, issued] = parts.slice(0, 4).map(decode);
      const fresh = now - Number(issued) <= GUEST_LIFETIME_DAYS * DAY_MS;
      return site === origin && fresh ? { id, name } : null;
    },
  };
}
