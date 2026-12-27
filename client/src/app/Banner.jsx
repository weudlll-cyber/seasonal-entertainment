// ============================================================
// File:        Banner.jsx
// Path:        client/src/app/Banner.jsx
// Project:     Seasonal Entertainment
// Description: The one banner of the site: a full-width line at the top of the main column (or of
//              a page) with its words, a link or buttons beside them, wrapping on a narrow
//              screen. Tone "warning" (the default; a red edge) or "info" (a winter-blue edge).
//              Used by the site banner, the update notice, the "sign-in ended" notice, the
//              two-factor reminder, the call reminders, the recording notice, the page-load
//              failure and the closed-registration line.
// ============================================================

import './Banner.css';

// role: "alert" is announced at once, "status" when the reader is free; className adds a hook
// of the caller (a test, or where the banner sits: the recording notice's own line), not its look.
/** @param {{ tone?: 'info' | 'warning', className?: string } & import('react').ComponentProps<'p'>} props */
export default function Banner({ tone = 'warning', className, ...paragraph }) {
  return (
    <p className={`banner banner--${tone}${className ? ` ${className}` : ''}`} {...paragraph} />
  );
}
