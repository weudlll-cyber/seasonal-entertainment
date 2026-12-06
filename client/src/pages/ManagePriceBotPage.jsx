// ============================================================
// File:        ManagePriceBotPage.jsx
// Path:        client/src/pages/ManagePriceBotPage.jsx
// Project:     Seasonal Entertainment
// Description: Manage price bot (/manage-price-bot), for admins only (decided 2026-12-06): the
//              price bot's own admin page (/price-bot-admin/admin, behind the host's nginx and
//              the site's /api/price-bot-admin/authorize; docs/BOTS.md) in BotAdminFrame, which
//              holds everything both bots' pages do alike. Off while features.priceBotAdmin is off.
// ============================================================

import BotAdminFrame from './BotAdminFrame.jsx';

const PRICE_BOT = {
  base: '/price-bot-admin',
  feature: 'priceBotAdmin',
  heading: 'Manage price bot',
  name: 'The price bot',
  frameTitle: 'Price bot admin',
  goal: 'manage the price bot',
};

export default function ManagePriceBotPage() {
  return <BotAdminFrame bot={PRICE_BOT} />;
}
