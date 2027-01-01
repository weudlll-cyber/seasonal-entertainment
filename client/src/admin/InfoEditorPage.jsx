// ============================================================
// File:        InfoEditorPage.jsx
// Path:        client/src/admin/InfoEditorPage.jsx
// Project:     Seasonal Entertainment
// Description: Create or edit one info page: address (slug), title, Markdown body with a live
//              preview (the same renderer the public page uses), save, publish/unpublish.
// ============================================================

import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/http.js';
import { FormField } from '../components/FormField.jsx';
import { SubmitButton } from '../components/KitButtons.jsx';
import Markdown from '../components/Markdown.jsx';
import { ActionButton, ActionMessage, useAction, useLoad } from '@seasonal/kit/react';

const EMPTY = { slug: '', title: '', body: '', status: 'draft' };

export default function InfoEditorPage() {
  const { id } = useParams(); // "new" for a new page
  const isNew = id === 'new';
  const navigate = useNavigate();
  const load = useLoad(
    () => (isNew ? EMPTY : api(`/admin/info/${id}`).then((data) => data.page)),
    id
  );
  const [page, setPage] = useState(isNew ? EMPTY : null); // the page as it is being edited
  const [notice, setNotice] = useState(null);
  const saving = useAction();
  if (page === null && load.kind === 'ready') setPage(load.value);

  const field = (name) => (event) => setPage({ ...page, [name]: event.target.value });

  function save(event) {
    event.preventDefault();
    setNotice(null);
    const body = { slug: page.slug, title: page.title, body: page.body };
    void saving.run(async () => {
      if (isNew) {
        const data = await api('/admin/info', { method: 'POST', body });
        navigate(`/admin/info/${data.page.id}`, { replace: true });
      } else {
        const data = await api(`/admin/info/${id}`, { method: 'PUT', body });
        setPage(data.page);
        setNotice('Saved.');
      }
    });
  }

  async function setStatus(status) {
    await api(`/admin/info/${id}/status`, { method: 'POST', body: { status } });
    setPage({ ...page, status });
    setNotice(
      status === 'published' ? 'Published: visible to everyone.' : 'Unpublished: now a draft.'
    );
  }

  if (!page)
    return load.kind === 'failed' ? <ActionMessage tone="error">{load.error}</ActionMessage> : null;
  return (
    <>
      <p>
        <Link to="/admin/info">← All info pages</Link>
      </p>
      <h2>{isNew ? 'New info page' : `Edit: ${page.title}`}</h2>
      {!isNew && (
        <p>
          Status: <strong>{page.status}</strong>{' '}
          {page.status === 'draft' ? (
            <ActionButton tone="primary" action={() => setStatus('published')}>
              Publish
            </ActionButton>
          ) : (
            <ActionButton action={() => setStatus('draft')}>Unpublish</ActionButton>
          )}
        </p>
      )}
      <div className="editor">
        <form className="form editor__form" onSubmit={save}>
          <FormField
            label="Address"
            name="slug"
            type="text"
            value={page.slug}
            onChange={field('slug')}
            hint={`Shown as /info/${page.slug || '…'}: lowercase letters, digits and "-".`}
            required
          />
          <FormField
            label="Title"
            name="title"
            type="text"
            value={page.title}
            onChange={field('title')}
            required
          />
          <label className="form-field">
            <span className="form-field__label">Text (Markdown)</span>
            <textarea name="body" rows={20} value={page.body} onChange={field('body')} />
          </label>
          {saving.error ? (
            <ActionMessage tone="error">{saving.error}</ActionMessage>
          ) : (
            notice && <ActionMessage tone="done">{notice}</ActionMessage>
          )}
          <SubmitButton busy={saving.busy} busyLabel="Saving…">
            Save
          </SubmitButton>
        </form>
        <section className="editor__preview" aria-label="Preview">
          <h3>Preview</h3>
          <h1>{page.title}</h1>
          <Markdown text={page.body} />
        </section>
      </div>
    </>
  );
}
