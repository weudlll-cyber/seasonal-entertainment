// ============================================================
// File:        SpeakerStandIn.jsx
// Path:        client/src/calls/SpeakerStandIn.jsx
// Project:     Seasonal Entertainment
// Description: What stands in a speaker's picture box while they show neither camera nor
//              screen (SpeakerTile.jsx, and the large speaker in Stage.jsx, which the call page
//              and the call inside a game, embed/EmbedCallView.jsx, both use): a member's player
//              figure as a bust, centred and the size of the letter it replaces (decided
//              2026-12-08); a guest, or anyone the server sent no figure for (a code the kit
//              cannot read included), keeps the name's first letter. Decorative: the tile's
//              name says who it is.
// ============================================================

import { parseFigure } from '@seasonal/kit';
import { Figure } from '@seasonal/kit/react';

// person: stageModel.personOf().
export default function SpeakerStandIn({ person }) {
  if (person.kind !== 'guest' && parseFigure(person.figure) !== undefined) {
    return (
      <Figure
        code={person.figure}
        view="bust"
        size="3rem"
        className="speaker-tile__figure"
        decorative
      />
    );
  }
  return (
    <span className="speaker-tile__initial" aria-hidden="true">
      {person.name.charAt(0).toUpperCase()}
    </span>
  );
}
