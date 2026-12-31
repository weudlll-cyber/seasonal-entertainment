// ============================================================
// File:        AdminAuditPage.jsx
// Path:        client/src/admin/AdminAuditPage.jsx
// Project:     Seasonal Entertainment
// Description: The audit log, newest first: when, who, what, on which target, before and
//              after. "Older entries" loads the next page.
// ============================================================

import { AUDIT_PAGE } from '@seasonal-entertainment/shared/adminLimits.js';
import { useState } from 'react';
import { api } from '../api/http.js';
import { formatWhen } from '../app/dates.js';
import { ActionButton, ActionMessage, useLoad } from '@seasonal/kit/react';

const show = (value) => (value === null ? '—' : JSON.stringify(value));

export default function AdminAuditPage() {
  const newest = useLoad(() => api('/admin/audit'));
  const [older, setOlder] = useState({ entries: [], more: null }); // what "Older entries" added
  const first = newest.kind === 'ready' ? newest.value.entries : [];
  const entries = [...first, ...older.entries];
  const more = older.more ?? first.length === AUDIT_PAGE;

  // The page of entries after the oldest one shown.
  async function showOlder() {
    const data = await api(`/admin/audit?before=${entries.at(-1).id}`);
    setOlder({
      entries: [...older.entries, ...data.entries],
      more: data.entries.length === AUDIT_PAGE,
    });
  }

  return (
    <>
      <h2>Audit log</h2>
      {newest.kind === 'failed' && <ActionMessage tone="error">{newest.error}</ActionMessage>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>What</th>
              <th>Target</th>
              <th>Before</th>
              <th>After</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{formatWhen(e.at)}</td>
                <td>{e.actor}</td>
                <td>{e.action}</td>
                <td>
                  {e.targetType} {e.targetId}
                </td>
                <td className="admin-json">{show(e.before)}</td>
                <td className="admin-json">{show(e.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more && <ActionButton action={showOlder}>Older entries</ActionButton>}
    </>
  );
}
