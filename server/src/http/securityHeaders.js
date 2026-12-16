// ============================================================
// File:        securityHeaders.js
// Path:        server/src/http/securityHeaders.js
// Project:     Seasonal Entertainment
// Description: Security response headers (helmet) with a strict Content-Security-Policy.
//              Everything the page loads comes from this origin; nothing inline may run, and no
//              JavaScript eval. WebAssembly may be compiled ('wasm-unsafe-eval'): the browser's
//              cryptography (libsodium, docs/AUTH.md) is WebAssembly, loaded from this origin.
//              The one other origin is the call service's (CALLS_URL, docs/CALLS.md), for
//              connections only. Permissions-Policy lets only this origin ask for the camera,
//              the microphone and screen capture (calls). No page may be framed
//              (frame-ancestors 'none'), except the embedded chat under /embed/: this site's
//              own pages and exactly the sites an admin approved may frame it
//              (frame-ancestors 'self' + that list, read per request; docs/EMBED.md). The
//              embed's login popup (/embed-login) keeps every rule but one: no
//              Cross-Origin-Opener-Policy, or the browser would cut it off from the embed that
//              opened it on another site's page (its opener), and the hand-over could not arrive.
//              The call view inside a game (/embed/call/<id>, docs/GAME-INTEGRATION.md section 9)
//              may be framed by this site's own pages only (frame-ancestors 'self', never the
//              approved sites; the page itself checks that its parent is a game under
//              /games/<slug>/), and asks for no camera, microphone or screen at all.
// ============================================================

import helmet from 'helmet';

// The built client uses only same-origin files: scripts and styles from /assets, images
// from /assets, data: URLs (the 2FA QR code) or blob: URLs (a direct message's picture, which
// the browser decrypts and shows from memory: client/src/chat/DirectFile.jsx), and API/WebSocket
// calls to this origin. blob: only for images and audio: a blob made by this page's own code
// (a direct message's picture or voice message, the recording just made, before it is sent).
const CSP_BASE = {
  defaultSrc: ["'self'"],
  // 'wasm-unsafe-eval' allows compiling WebAssembly only; JavaScript eval stays forbidden.
  scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
  styleSrc: ["'self'"],
  imgSrc: ["'self'", 'data:', 'blob:'],
  // Voice messages: a room's from /api/chat/files/<id>/audio, a direct message's and the recording
  // before sending from blob: URLs.
  mediaSrc: ["'self'", 'blob:'],
  fontSrc: ["'self'"],
  connectSrc: ["'self'"],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
};

const PERMISSIONS_POLICY = 'camera=(self), microphone=(self), display-capture=(self)';
// The call view only listens: not even this origin may capture anything there.
const CALL_VIEW_PERMISSIONS = 'camera=(), microphone=(), display-capture=()';

// The embedded chat's pages (client/src/embed/), and its login popup (not frameable at all).
const EMBED_PREFIX = '/embed/';
const EMBED_LOGIN_PATH = '/embed-login';
const CALL_VIEW_PREFIX = '/embed/call/';

// calls: config.calls or null. The call service is reached over its WebSocket (signalling)
// and over https at the same host (livekit-client's connection check after a failed
// connect); media flows over WebRTC, which the CSP does not govern. embedAncestors: for an
// /embed/ page, the approved foreign sites (embed/origins.js); its policy differs only in who
// may frame it.
/**
 * @param {any} calls
 * @param {{ embedAncestors?: string[] }} [options]
 */
function cspDirectives(calls, { embedAncestors } = {}) {
  const callOrigins = calls ? [calls.url, calls.httpOrigin] : [];
  return {
    ...CSP_BASE,
    connectSrc: ["'self'", ...callOrigins],
    frameAncestors: embedAncestors ? ["'self'", ...embedAncestors] : CSP_BASE.frameAncestors,
  };
}

// embedOrigins: the approved sites (embed/origins.js); its list() keeps the same array until
// the list changes, so the embed pages' headers are rebuilt only after a change.
export function securityHeaders(config, embedOrigins) {
  const headersFor = (embedAncestors, { opener = false } = {}) =>
    helmet({
      // useDefaults: false so nothing looser than the list above sneaks in.
      contentSecurityPolicy: {
        useDefaults: false,
        directives: cspDirectives(config.calls, { embedAncestors }),
      },
      // X-Frame-Options knows no list of sites; frame-ancestors decides for the embed pages.
      xFrameOptions: embedAncestors ? false : { action: 'sameorigin' },
      referrerPolicy: { policy: 'same-origin' },
      // opener: the login popup must stay reachable from the embed that opened it.
      crossOriginOpenerPolicy: opener ? false : { policy: 'same-origin' },
    });
  const site = headersFor(undefined);
  // frame-ancestors 'self' only; X-Frame-Options would say the same.
  const callView = headersFor([]);
  const loginPopup = headersFor(undefined, { opener: true });
  let embed = { list: null, headers: null };
  const embedHeaders = () => {
    const list = embedOrigins.list();
    if (embed.list !== list) embed = { list, headers: headersFor(list) };
    return embed.headers;
  };
  return (req, res, next) => {
    if (req.path.startsWith(CALL_VIEW_PREFIX)) {
      res.setHeader('Permissions-Policy', CALL_VIEW_PERMISSIONS);
      return callView(req, res, next);
    }
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    if (req.path.startsWith(EMBED_PREFIX)) return embedHeaders()(req, res, next);
    (req.path === EMBED_LOGIN_PATH ? loginPopup : site)(req, res, next);
  };
}
