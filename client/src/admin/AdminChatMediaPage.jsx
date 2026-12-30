// ============================================================
// File:        AdminChatMediaPage.jsx
// Path:        client/src/admin/AdminChatMediaPage.jsx
// Project:     Seasonal Entertainment
// Description: Admin "Chat media" page: the site's own sticker and GIF library (no outside
//              GIF service, decided 2026-10-17). Create packs, then rename, (de)activate,
//              reorder them and manage their items (MediaPackSection). Limits are shown here;
//              the server enforces them. Each pack's last upload's refused files are kept here,
//              since a pack's section is built anew after every change.
// ============================================================

import { GIF_LIMITS, STICKER_LIMITS } from '@seasonal-entertainment/shared/adminLimits.js';
import { useEffect, useState } from 'react';
import { api } from '../api/http.js';
import MediaPackSection from './MediaPackSection.jsx';
import { swapped } from './reorder.js';
import { savedKey } from './savedKey.js';
import { useRunAndReload } from './useRunAndReload.js';
import { ActionMessage } from '@seasonal/kit/react';

export default function AdminChatMediaPage() {
  const [packs, setPacks] = useState([]);
  const { error, setError, version, reload, run } = useRunAndReload();
  const [refusedUploads, setRefusedUploads] = useState({}); // pack id -> [{ file, reason }]

  useEffect(() => {
    api('/admin/chat/media')
      .then((data) => setPacks(data.packs))
      .catch((err) => setError(err.message));
  }, [version, setError]);

  function uploaded(packId, refused) {
    setRefusedUploads((all) => ({ ...all, [packId]: refused }));
    reload();
  }

  function move(index, step) {
    const ids = swapped(
      packs.map((p) => p.id),
      index,
      step
    );
    run(() => api('/admin/chat/media/packs/reorder', { method: 'POST', body: { ids } }));
  }

  function createPack(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(async () => {
      await api('/admin/chat/media/packs', {
        method: 'POST',
        body: { name: data.get('name'), kind: data.get('kind') },
      });
      form.reset();
    });
  }

  return (
    <>
      <h2>Chat media</h2>
      <p>
        Stickers: WebP or PNG, at most {STICKER_LIMITS.maxBytes / 1024} KB and{' '}
        {STICKER_LIMITS.maxSide} px per side. GIFs: GIF or animated WebP, at most{' '}
        {GIF_LIMITS.maxBytes / 1024 / 1024} MB and {GIF_LIMITS.maxSide} px per side. Members send
        them; guests cannot.
      </p>
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
      <form className="admin-row-actions" onSubmit={createPack}>
        <input name="name" aria-label="New pack name" placeholder="New pack name" required />
        <select name="kind" aria-label="New pack kind" defaultValue="sticker">
          <option value="sticker">Stickers</option>
          <option value="gif">GIFs</option>
        </select>
        <button className="button" type="submit">
          Add pack
        </button>
      </form>
      {packs.map((pack, index) => (
        <MediaPackSection
          key={savedKey({ id: pack.id, name: pack.name, active: pack.active })}
          pack={pack}
          isFirst={index === 0}
          isLast={index === packs.length - 1}
          onMove={(step) => move(index, step)}
          onRun={run}
          refused={refusedUploads[pack.id]}
          onUploaded={(refused) => uploaded(pack.id, refused)}
        />
      ))}
    </>
  );
}
