// ============================================================
// File:        MenuButton.jsx
// Path:        client/src/chat/MenuButton.jsx
// Project:     Seasonal Entertainment
// Description: A button opening a small keyboard-operable menu: Enter, Space or ArrowDown open
//              it with the first item focused; arrows move, Escape closes and returns to the
//              button, Tab closes. An item may ask first (confirm: destructive actions): the
//              kit's confirmation (useConfirm) then asks in the page, beside the button. Used by a member's name
//              (NameMenu), a message's "…" (MessageMenu) and, through index.js, by hosts (the
//              call stage's speaker menu).
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { useConfirm } from '@seasonal/kit/react';
import './ChatMenu.css';

// items: [{ label, run, confirm?: { question, action } }]; label: the menu's name;
// buttonLabel: the button's accessible name, and its tooltip, when its content is only a sign
// ("…"); className: the button's class; children: what the button shows; header: shown above
// the items, not focusable (a member's Discord steps in the name menu).
/**
 * @param {{ items: object[], label: string, buttonLabel?: string, className?: string,
 *   header?: import('react').ReactNode, children?: import('react').ReactNode }} props
 */
export default function MenuButton({ items, label, buttonLabel, className, header, children }) {
  const [open, setOpen] = useState(false);
  const confirm = useConfirm(); // the question of an item that asks first, in the kit's place
  const button = useRef(null);
  const menu = useRef(null);

  useEffect(() => {
    if (open) menu.current?.querySelector('[role="menuitem"]')?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function choose(item) {
    close();
    if (item.confirm) {
      confirm.ask({
        question: item.confirm.question,
        confirmLabel: item.confirm.action,
        keepLabel: 'Cancel',
        danger: true,
        action: item.run,
      });
      return;
    }
    Promise.resolve(item.run()).catch(() => {});
  }

  function onMenuKey(event) {
    const entries = [...menu.current.querySelectorAll('[role="menuitem"]')];
    const at = entries.indexOf(document.activeElement);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && entries.length) {
      event.preventDefault();
      entries[(at + step + entries.length) % entries.length].focus();
    } else if (event.key === 'Escape') {
      event.stopPropagation(); // closes the menu only, not a drawer around it
      close();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <span className="chat-menu">
      <button
        ref={button}
        type="button"
        className={className}
        aria-label={buttonLabel}
        title={buttonLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {children}
      </button>
      {open && (
        <ul
          ref={menu}
          className="chat-menu__list"
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
        >
          {header && (
            <li role="none" className="chat-menu__header">
              {header}
            </li>
          )}
          {items.map((item) => (
            <li key={item.label} role="none">
              <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(item)}>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {confirm.element}
    </span>
  );
}
