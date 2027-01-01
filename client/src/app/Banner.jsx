// ============================================================
// File:        Banner.jsx
// Path:        client/src/app/Banner.jsx
// Project:     Seasonal Entertainment
// Description: The one banner of the site: a full-width line at the top of the main column (or of
//              a page) with its words, a link or buttons beside them, wrapping on a narrow
//              screen. Tone "info" (the default; a winter-blue edge) or "warning" (a red edge).
//              Used only by the site banner (SiteBanner.jsx, BannerLine): the kit's Banner (the
//              update notice, the sign-in notice, the reminders, the page-load failure) always
//              announces itself, and the admin's preview of the site banner must not be read
//              out on every keystroke (kit finding, left as it is). Every other banner is the kit's.
// ============================================================

import './Banner.css';

// role: "alert" is announced at once, "status" when the reader is free; className adds a hook
// of the caller (a test, or where the banner sits: the recording notice's own line), not its look.
/** @param {{ tone?: 'info' | 'warning', className?: string } & import('react').ComponentProps<'p'>} props */
export default function Banner({ tone = 'info', className, ...paragraph }) {
  return (
    <p className={`banner banner--${tone}${className ? ` ${className}` : ''}`} {...paragraph} />
  );
}
