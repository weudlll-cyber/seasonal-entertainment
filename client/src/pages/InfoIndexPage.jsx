// ============================================================
// File:        InfoIndexPage.jsx
// Path:        client/src/pages/InfoIndexPage.jsx
// Project:     Seasonal Entertainment
// Description: /info: a link to the token prices (/info/prices, docs/BOTS.md), then the list
//              of published info pages, in the order the admins set. Loading, nothing yet and
//              a failed load are the kit's LoadState.
// ============================================================

import { LoadState, useLoad } from '@seasonal/kit/react';
import { Link } from 'react-router';
import { api } from '../api/http.js';

export default function InfoIndexPage() {
  const load = useLoad(() => api('/info'));

  return (
    <section className="page">
      <h1>Info</h1>
      <p>
        <Link to="/info/prices">Prices and charts</Link> of the four Seasonal Tokens.
      </p>
      {load.kind === 'loading' && <LoadState status="loading" />}
      {load.kind === 'failed' && (
        <LoadState status="failed" onRetry={load.retry}>
          {load.error}
        </LoadState>
      )}
      {load.kind === 'ready' && load.value.pages.length === 0 && (
        <LoadState status="empty">No pages yet.</LoadState>
      )}
      {load.kind === 'ready' && load.value.pages.length > 0 && (
        <ul className="link-list">
          {load.value.pages.map((page) => (
            <li key={page.slug}>
              <Link to={`/info/${page.slug}`}>{page.title}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
