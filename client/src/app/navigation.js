// ============================================================
// File:        navigation.js
// Path:        client/src/app/navigation.js
// Project:     Seasonal Entertainment
// Description: The one definition of the site's navigation: the sidebar's main items (with
//              their icons and season dots; Polls has no season of its own), the Calls item, the staff items (Site banner,
//              Admin, Manage events, Manage price bot) and who sees them, the legal links (with "Not financial
//              advice"), and the admin area's sections, and which pages get the chat button.
//              Used by the sidebar, the admin layout and their tests.
// ============================================================

import { DISCLAIMER_PATH } from '@seasonal-entertainment/shared/disclaimer.js';
import { inEmbedLoginFlow } from '../session/nextPage.js';

// Sidebar order (decided 2026-10-17). "Seasonal Tokens" is the info section. `dot`: the
// season colour of the section's quarter of the logo, shown as a small dot (docs/DESIGN.md).
export const MAIN_NAV = [
  { to: '/', label: 'Home', icon: 'home' },
  // For everyone, below Home (2026-10-23): the five steps of the Start here page.
  { to: '/start', label: 'Start here', icon: 'start' },
  { to: '/games', label: 'Games', icon: 'games', dot: 'spring' },
  { to: '/events', label: 'Events', icon: 'events', dot: 'summer' },
  { to: '/chat', label: 'Chat', icon: 'chat', dot: 'autumn' },
  // After Calls (the sidebar puts Calls right after Chat): polls for everyone (2026-11-10).
  { to: '/polls', label: 'Polls', icon: 'poll' },
  { to: '/info', label: 'Seasonal Tokens', icon: 'tokens' },
];

// A call's own page (/calls/<id>): its own chat (no chat drawer) and the sidebar as a rail.
export const isCallPage = (pathname) => /^\/calls\/\d+/.test(pathname);

// Calls: after Chat, shown when calls are set up (admins always: they see "not configured").
export const CALLS_ITEM = { to: '/calls', label: 'Calls', icon: 'mic', dot: 'winter' };

const ADMIN_ITEM = { to: '/admin', label: 'Admin', icon: 'admin' };
// Organisers set the site banner (2026-11-01); admins do it on Admin → Settings.
const BANNER_ITEM = { to: '/banner', label: 'Site banner', icon: 'megaphone' };
// The event bot's admin page inside the site (decided 2026-10-20), for organisers and admins
// (2026-11-01); only while the server is set up for it (features.botAdmin, the session answer).
const MANAGE_EVENTS_ITEM = {
  to: '/manage-events',
  label: 'Manage events',
  icon: 'manageEvents',
};

// The price bot's admin page, for admins only (decided 2026-12-06: organisers may not), while
// the server is set up for it (features.priceBotAdmin).
const MANAGE_PRICE_BOT_ITEM = {
  to: '/manage-price-bot',
  label: 'Manage price bot',
  icon: 'managePriceBot',
};

// Pages without the chat button and drawer: the full chat page and a call page (its own chat)
// have the chat already; the admin area and the bots' pages (whose own buttons the chat button
// would cover) keep the screen to themselves; the login popup is a small window for one step.
const NO_CHAT_BUTTON = [MANAGE_EVENTS_ITEM.to, MANAGE_PRICE_BOT_ITEM.to, '/chat'];
export const hasChatButton = (pathname, search) =>
  !NO_CHAT_BUTTON.includes(pathname) &&
  !isCallPage(pathname) &&
  !pathname.startsWith('/admin') &&
  !inEmbedLoginFlow(search);

// The items below the divider for this account: Admin for admins only (as before the shell),
// Site banner for organisers, Manage events for both while it is set up, Manage price bot for
// admins while it is set up. The pages check the role again, and the server on every request.
// features: the session's (SessionContext.jsx).
export function staffNavFor(user, features = {}) {
  const manage = features.botAdmin ? [MANAGE_EVENTS_ITEM] : [];
  if (user?.role === 'admin') {
    return [ADMIN_ITEM, ...manage, ...(features.priceBotAdmin ? [MANAGE_PRICE_BOT_ITEM] : [])];
  }
  if (user?.role === 'organiser') return [BANNER_ITEM, ...manage];
  return [];
}

// Imprint, Privacy and the Disclaimer are info pages (slugs "imprint", "privacy" and
// "disclaimer"); the Disclaimer's link says what it is about on every page (2026-10-23).
export const LEGAL_NAV = [
  { to: '/info/imprint', label: 'Imprint' },
  { to: '/info/privacy', label: 'Privacy' },
  { to: DISCLAIMER_PATH, label: 'Not financial advice' },
];

// Sections of the admin area (/admin); each later area adds its editor here. feature: shown
// only while the server has that optional feature (the session's features).
export const ADMIN_NAV = [
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/info', label: 'Info pages' },
  { to: '/admin/games', label: 'Games' },
  { to: '/admin/chat', label: 'Chat' },
  { to: '/admin/chat-media', label: 'Chat media' },
  { to: '/admin/discord', label: 'Discord steps', feature: 'discord' },
  { to: '/admin/settings', label: 'Settings' },
  { to: '/admin/embedding', label: 'Embedding' },
  { to: '/admin/audit', label: 'Audit log' },
];
