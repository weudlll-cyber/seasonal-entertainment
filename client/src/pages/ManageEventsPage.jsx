// ============================================================
// File:        ManageEventsPage.jsx
// Path:        client/src/pages/ManageEventsPage.jsx
// Project:     Seasonal Entertainment
// Description: Manage events (/manage-events), for organisers and admins: the event bot's own
//              admin page (/bot-admin/admin, behind the host's nginx and the site's
//              /api/bot-admin/authorize; docs/BOTS.md) in BotAdminFrame, which holds everything
//              both bots' pages do alike. Off while features.botAdmin is off.
// ============================================================

import BotAdminFrame from './BotAdminFrame.jsx';

const EVENT_BOT = {
  base: '/bot-admin',
  feature: 'botAdmin',
  heading: 'Manage events',
  name: 'The event bot',
  frameTitle: 'Event bot admin',
  goal: 'manage events',
};

export default function ManageEventsPage() {
  return <BotAdminFrame bot={EVENT_BOT} />;
}
