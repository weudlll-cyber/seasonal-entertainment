// ============================================================
// File:        AdminInfoListPage.jsx
// Path:        client/src/admin/AdminInfoListPage.jsx
// Project:     Seasonal Entertainment
// Description: Admin list of all info pages (drafts too): status, last change, move up/down
//              (the order of the public Info index), links to edit and to create a new page.
// ============================================================

import { Link } from 'react-router';
import { api } from '../api/http.js';
import { formatWhen } from '../app/dates.js';
import { KitButton } from '../components/KitButtons.jsx';
import { swapped } from './reorder.js';
import { useRunAndReload } from './useRunAndReload.js';
import { ActionMessage } from '@seasonal/kit/react';

export default function AdminInfoListPage() {
  const { data, error, run } = useRunAndReload(() => api('/admin/info'));
  const pages = data?.pages ?? [];

  function move(index, delta) {
    const ids = swapped(
      pages.map((p) => p.id),
      index,
      delta
    );
    return run(() => api('/admin/info/reorder', { method: 'POST', body: { ids } }));
  }

  return (
    <>
      <h2>Info pages</h2>
      <p>
        <Link className="button" to="/admin/info/new">
          New page
        </Link>
      </p>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Address</th>
              <th>Status</th>
              <th>Last change</th>
              <th>Order</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((page, index) => (
              <tr key={page.id}>
                <td>
                  <Link to={`/admin/info/${page.id}`}>{page.title}</Link>
                </td>
                <td>/info/{page.slug}</td>
                <td>{page.status}</td>
                <td>
                  {formatWhen(page.updatedAt)} {page.updatedBy}
                </td>
                <td>
                  <div className="admin-row-actions">
                    <KitButton
                      disabled={index === 0}
                      aria-label={`Move ${page.title} up`}
                      title={`Move ${page.title} up`}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </KitButton>
                    <KitButton
                      disabled={index === pages.length - 1}
                      aria-label={`Move ${page.title} down`}
                      title={`Move ${page.title} down`}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </KitButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
