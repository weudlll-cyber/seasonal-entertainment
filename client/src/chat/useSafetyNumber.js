// ============================================================
// File:        useSafetyNumber.js
// Path:        client/src/chat/useSafetyNumber.js
// Project:     Seasonal Entertainment
// Description: A direct conversation's safety number (docs/CHAT.md, "Safety numbers"): made
//              in this browser from the member's own public key (from the private key) and the
//              partner's current one (shared/crypto.js, loaded when needed); whether the member
//              marked it as verified (the sealed marks the server keeps, safetyMarks.js, so the
//              mark holds on every device); and whether the partner's key changed since this
//              device last saw it (trust on first use), which also removes the mark. `failed`:
//              the last change of the mark did not reach the server.
// ============================================================

import { useEffect, useState } from 'react';
import { loadCrypto } from '../api/loadCrypto.js';
import { changeMark, loadMarks } from './safetyMarks.js';
import { partnerKeyChanged } from './safetyStore.js';

// meId: undefined while the session loads; partnerKey: { keyId, publicKey } or null (the
// partner has no key yet).
// Returns { number, verified, keyChanged, failed, mark(), unmark() }; number is null until made.
export function useSafetyNumber(meId, partnerId, partnerKey, privateKey) {
  const [made, setMade] = useState(null); // { publicKey, number } for the partner key it is for
  const [keyChanged, setKeyChanged] = useState(false);
  const [marks, setMarks] = useState(null); // null until the server's marks are read
  const [failed, setFailed] = useState(false);
  const partnerKeyId = partnerKey?.keyId;
  const partnerPublicKey = partnerKey?.publicKey;

  useEffect(() => {
    if (meId === undefined || partnerKeyId === undefined) return;
    // Checked once per key the page gets to see: the notice stays while the page is open.
    if (partnerKeyChanged(meId, partnerId, partnerKeyId)) setKeyChanged(true);
  }, [meId, partnerId, partnerKeyId]);

  useEffect(() => {
    if (!partnerPublicKey || !privateKey) return undefined;
    let current = true;
    loadCrypto().then(async ({ publicKeyOf, safetyNumber }) => {
      const number = await safetyNumber(await publicKeyOf(privateKey), partnerPublicKey);
      if (current) setMade({ publicKey: partnerPublicKey, number });
    });
    return () => {
      current = false;
    };
  }, [partnerPublicKey, privateKey]);

  useEffect(() => {
    if (!privateKey) return undefined;
    let current = true;
    loadMarks(privateKey).then(
      (read) => current && setMarks(read),
      () => current && setMarks({})
    );
    return () => {
      current = false;
    };
  }, [privateKey]);

  // Makes (number: the groups) or removes (null) this partner's mark on the server.
  async function change(number) {
    try {
      setMarks(await changeMark(privateKey, partnerId, number && number.join(' ')));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  // A partner key that changed takes the mark away (the member must compare again).
  useEffect(() => {
    if (keyChanged && privateKey) change(null);
  }, [keyChanged, privateKey, partnerId]);

  // A number made for an earlier partner key is never shown for the new one.
  const number = made && made.publicKey === partnerPublicKey ? made.number : null;
  return {
    number,
    verified: number !== null && marks?.[partnerId] === number.join(' '),
    keyChanged,
    failed,
    mark: async () => {
      await change(number);
      setKeyChanged(false);
    },
    unmark: () => change(null),
  };
}
