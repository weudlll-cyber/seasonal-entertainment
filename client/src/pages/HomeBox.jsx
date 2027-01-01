// ============================================================
// File:        HomeBox.jsx
// Path:        client/src/pages/HomeBox.jsx
// Project:     Seasonal Entertainment
// Description: A box of the home page: the kit's Panel (a card that clips at its rounded frame) with the
//              box's faint part of the logo behind the content (the Panel's `wash`), named by its label
//              (no heading of the Panel's own: a box that has a heading holds it as content). The
//              box's place in the grid, its padding and its content's layout are home CSS
//              (LandingPage.css, on the class `home__card` and the Panel's body). The body never
//              scrolls: a list inside it is its own scroll area (useScrollTabStop).
// ============================================================

import { Panel } from '@seasonal/kit/react';

// A box's faint logo part: decoration behind its content; lazy, as on a phone most boxes start
// below the fold.
export const Wash = ({ src }) => (
  <img className="home__wash" src={src} alt="" aria-hidden="true" loading="lazy" />
);

// wash: the image's address; className: the box's own class (home__game, ...); the rest reaches
// the Panel (label, ground, the rotation's mouse and focus handlers).
export default function HomeBox({ wash, className, ...rest }) {
  return (
    <Panel
      scroll={false}
      className={`home__card ${className}`}
      wash={<Wash src={wash} />}
      {...rest}
    />
  );
}
