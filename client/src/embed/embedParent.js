// ============================================================
// File:        embedParent.js
// Path:        client/src/embed/embedParent.js
// Project:     Seasonal Entertainment
// Description: The page that frames this one (docs/EMBED.md): whether there is one, and its origin
//              as the browser reports it. FOREIGN_EMBED is decided once, when the page loads,
//              because a page's parent never changes: true when another site frames this page.
//              embedAuth.js, api/http.js and keys/KeyContext.jsx read it before anything renders.
// ============================================================

export const framed = () => window.parent !== window;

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

const parent = parentOrigin();
export const FOREIGN_EMBED = Boolean(parent) && parent !== window.location.origin;
