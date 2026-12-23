// ============================================================
// File:        Disclosure.jsx
// Path:        client/src/components/Disclosure.jsx
// Project:     Seasonal Entertainment
// Description: A collapsible section (the account page's sections, docs/DESIGN.md "Account
//              page"): a heading whose real button opens and closes the panel (aria-expanded,
//              aria-controls; Enter and Space as for every button), with the title and, while
//              given, one short status line under it. The open state is the kit's useDisclosure.
//              With `remember` (a storage key) the member's own opening and closing is kept in
//              this browser as a list of section ids (localStorage through app/storage.js, so
//              blocked storage only means nothing is remembered); `reveal` opens the section for
//              a deep link or a notice that needs it, without remembering that. The panel stays
//              mounted while closed (hidden), so its forms keep what was typed and load as they
//              would open; it is a region named by the title. `id` is the section's anchor (#id).
// ============================================================

import { useDisclosure } from '@seasonal/kit/react';
import { useEffect } from 'react';
import Icon from '../app/icons.jsx';
import { readStored, writeStored } from '../app/storage.js';
import './Disclosure.css';

function remembered(storageKey) {
  try {
    const ids = JSON.parse(readStored(storageKey));
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  } catch {
    return []; // nothing stored yet, or not JSON
  }
}

// Only this click changes what is remembered: a section a link opened stays unremembered.
function keep(storageKey, id, open) {
  const kept = new Set(remembered(storageKey));
  if (open) kept.add(id);
  else kept.delete(id);
  writeStored(storageKey, kept.size ? JSON.stringify([...kept]) : null);
}

/** @param {{ id: string, title: any, status?: any, remember?: string, reveal?: boolean, className?: string, children: any }} props */
export default function Disclosure({
  id,
  title,
  status,
  remember: storageKey,
  reveal = false,
  className,
  children,
}) {
  const { open, toggle, show, panelId } = useDisclosure(
    reveal || (storageKey ? remembered(storageKey).includes(id) : false)
  );
  useEffect(() => {
    if (reveal) show();
  }, [reveal, show]);
  const titleId = `${id}-title`;
  return (
    <section id={id} className={['disclosure', className].filter(Boolean).join(' ')}>
      <h2 className="disclosure__heading">
        <button
          type="button"
          className="disclosure__button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            if (storageKey) keep(storageKey, id, !open);
            toggle();
          }}
        >
          <span className="disclosure__text">
            <span id={titleId} className="disclosure__title">
              {title}
            </span>
            {status && <span className="disclosure__status">{status}</span>}
          </span>
          <Icon name="chevron" size={20} />
        </button>
      </h2>
      <div
        id={panelId}
        className="disclosure__panel"
        role="region"
        aria-labelledby={titleId}
        hidden={!open}
      >
        {children}
      </div>
    </section>
  );
}
