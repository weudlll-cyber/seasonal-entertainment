// ============================================================
// File:        botAdminBots.js
// Path:        client/src/pages/botAdminBots.js
// Project:     Seasonal Entertainment
// Description: The two bots whose own admin pages the site shows in BotAdminFrame.jsx (App.jsx
//              routes them; docs/BOTS.md). Manage events (/manage-events), for organisers and
//              admins: the event bot's page (/bot-admin/admin, behind the host's nginx and the
//              site's /api/bot-admin/authorize), off while features.botAdmin is off. Manage price
//              bot (/manage-price-bot), for admins only (decided 2026-12-06): the price bot's page
//              (/price-bot-admin/admin, /api/price-bot-admin/authorize), off while
//              features.priceBotAdmin is off. base: where the bot serves everything; feature: the
//              session's feature name; goal: for the 2FA hint.
// ============================================================

export const EVENT_BOT = {
  base: '/bot-admin',
  feature: 'botAdmin',
  heading: 'Manage events',
  name: 'The event bot',
  frameTitle: 'Event bot admin',
  goal: 'manage events',
};

export const PRICE_BOT = {
  base: '/price-bot-admin',
  feature: 'priceBotAdmin',
  heading: 'Manage price bot',
  name: 'The price bot',
  frameTitle: 'Price bot admin',
  goal: 'manage the price bot',
};
