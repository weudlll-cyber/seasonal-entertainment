// ============================================================
// File:        InfoPage.jsx
// Path:        client/src/pages/InfoPage.jsx
// Project:     Seasonal Entertainment
// Description: /info/<slug>: one published info page, its Markdown rendered safely. Drafts
//              and unknown slugs show the 404 page. Loading and a failed load are the kit's
//              LoadState.
// ============================================================

import { LoadState, useLoad } from '@seasonal/kit/react';
import { Link, useParams } from 'react-router';
import { api } from '../api/http.js';
import Markdown from '../components/Markdown.jsx';
import NotFoundPage from './NotFoundPage.jsx';

// The page, or null when there is none (404): any other failure is the load's.
const fetchPage = (slug) =>
  api(`/info/${encodeURIComponent(slug)}`).then(
    (data) => data.page,
    (err) => {
      if (err.status === 404) return null;
      throw err;
    }
  );

export default function InfoPage() {
  const { slug } = useParams();
  const load = useLoad(() => fetchPage(slug), slug);

  if (load.kind === 'ready' && load.value === null) return <NotFoundPage />;
  return (
    <article className="page">
      <p>
        <Link to="/info">← All info pages</Link>
      </p>
      {load.kind === 'loading' && <LoadState status="loading" />}
      {load.kind === 'failed' && (
        <LoadState status="failed" onRetry={load.retry}>
          {load.error}
        </LoadState>
      )}
      {load.kind === 'ready' && (
        <>
          <h1>{load.value.title}</h1>
          <Markdown text={load.value.body} />
        </>
      )}
    </article>
  );
}
