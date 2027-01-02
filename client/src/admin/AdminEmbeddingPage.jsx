// ============================================================
// File:        AdminEmbeddingPage.jsx
// Path:        client/src/admin/AdminEmbeddingPage.jsx
// Project:     Seasonal Entertainment
// Description: Admin "Embedding" (/admin/embedding): the other sites allowed to show the chat
//              in a frame (owner decision 2026-10-19; docs/EMBED.md). Exact https addresses,
//              checked and normalised by the server; adding and removing are audited.
//              Removing a site ends every login of the chat there at once. Each site has its
//              own rules for guests (SiteRules.jsx), else the "Other sites" settings apply.
// ============================================================

import SiteRules, { RULE_LABELS } from './SiteRules.jsx';
import { useState } from 'react';
import { api } from '../api/http.js';
import { FormField } from '../components/FormField.jsx';
import { SubmitButton } from '../components/KitButtons.jsx';
import { ActionMessage, ConfirmButton, Panel, useAction, useLoad } from '@seasonal/kit/react';

export default function AdminEmbeddingPage() {
  const load = useLoad(() => api('/admin/embed-origins'));
  const [changed, setChanged] = useState(null); // the list as the last change answered it
  const { busy, error: refused, run } = useAction();
  const [notice, setNotice] = useState(null);
  const error = refused ?? (load.kind === 'failed' ? load.error : null);
  const data = changed ?? (load.kind === 'ready' ? load.value : null);
  const origins = data?.origins ?? null;
  const rules = data?.rules ?? {}; // { origin: { rule: value } } and the globals
  const globals = data?.globals ?? {};

  // Makes the change and shows the list it answers with; rejects when the server refuses it.
  async function change(method, origin, done, path = '', extra = {}) {
    setNotice(null);
    setChanged(await api(`/admin/embed-origins${path}`, { method, body: { origin, ...extra } }));
    setNotice(done);
  }

  function add(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const origin = new FormData(form).get('origin');
    void run(async () => {
      await change('POST', origin, 'Site added.');
      form.reset();
    });
  }

  return (
    <section>
      <h2>Embedding</h2>
      <p>
        Sites listed here may show the chat in a frame on their pages. Members log in there in a
        small window on this site; their private messages work there too. This site&apos;s own pages
        never need to be listed.
      </p>
      <form className="form card" onSubmit={add}>
        <FormField
          label="Site address"
          name="origin"
          type="text"
          placeholder="https://game.example.org"
          hint="Exactly one site: https, no path, no wildcards."
          required
        />
        <SubmitButton busy={busy}>Add site</SubmitButton>
      </form>
      {error ? (
        <ActionMessage tone="error">{error}</ActionMessage>
      ) : (
        notice && <ActionMessage tone="done">{notice}</ActionMessage>
      )}
      {origins && origins.length === 0 && <p>No other site may embed the chat.</p>}
      {origins && origins.length > 0 && (
        <ul aria-label="Sites allowed to embed the chat">
          {origins.map((origin) => (
            <li key={origin}>
              <Panel scroll={false} className="embed-site" label={origin}>
                <code>{origin}</code>{' '}
                <ConfirmButton
                  danger
                  label="Remove"
                  question={`Remove ${origin}? It can no longer show the chat.`}
                  confirmLabel="Remove"
                  action={() => change('DELETE', origin, `${origin} removed.`)}
                />
                <SiteRules
                  origin={origin}
                  rules={rules[origin]}
                  globals={globals}
                  onChange={(rule, value) =>
                    run(() =>
                      change(
                        'PUT',
                        origin,
                        `${RULE_LABELS[rule]} on ${origin}: ${value}.`,
                        '/rules',
                        {
                          rule,
                          value,
                        }
                      )
                    )
                  }
                />
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
