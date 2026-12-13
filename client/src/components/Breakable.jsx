// ============================================================
// File:        Breakable.jsx
// Path:        client/src/components/Breakable.jsx
// Project:     Seasonal Entertainment
// Description: A user name or an email address that may wrap where it reads as two words:
//              after "_", "." and "-", and before "@". The text itself is unchanged (<wbr> adds
//              no character), so it copies and is read out as written. A part still longer than
//              its line breaks inside (overflow-wrap in the stylesheet of its place).
// ============================================================

import { Fragment } from 'react';

const BREAKS = /(?<=[_.-])|(?=@)/;

export default function Breakable({ text }) {
  return text.split(BREAKS).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}
