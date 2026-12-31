// ============================================================
// File:        AdminRecap.jsx
// Path:        client/src/admin/AdminRecap.jsx
// Project:     Seasonal Entertainment
// Description: The admin chat page's "Weekly recap" (docs/CHAT.md, "Weekly recap"): the site
//              posts it every Monday from 09:00 Vienna time; "Post recap now" posts one at once
//              to try it out (POST /api/admin/recap, audited). It does not replace Monday's.
// ============================================================

import { useState } from 'react';
import { api } from '../api/http.js';
import { ActionButton, ActionMessage } from '@seasonal/kit/react';

export default function AdminRecap() {
  const [notice, setNotice] = useState(null);

  async function postNow() {
    setNotice(null);
    const { message } = await api('/admin/recap', { method: 'POST' });
    setNotice(`Posted in "${message.room}".`);
  }

  return (
    <>
      <h3>Weekly recap</h3>
      <p>
        Posted by the site every Monday from 09:00 Vienna time in Announcements: the week&apos;s
        price changes, the next 7 days&apos; events and calls, and new call recordings.
      </p>
      <ActionButton action={postNow}>Post recap now</ActionButton>
      {notice && <ActionMessage tone="done">{notice}</ActionMessage>}
    </>
  );
}
