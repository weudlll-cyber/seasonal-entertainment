// ============================================================
// File:        safetyNumber.test.jsx
// Path:        client/src/chat/safetyNumber.test.jsx
// Project:     Seasonal Entertainment
// Description: Safety numbers of direct conversations (docs/CHAT.md, "Safety numbers"), with
//              real cryptography: both members see the same 12 groups of 5 digits under the
//              conversation's "…" → "Verify safety number"; a new key gives another number;
//              a partner key that changed since this device last saw it shows the notice and
//              removes the verified mark, and sending stays possible; the mark is kept on the
//              server, sealed (the fake server here holds the blob): it holds on another device
//              and after logging out and in, nothing of it stays in the browser, a changed blob
//              or a new key of the member's own reads as no marks, and a mark that cannot be
//              saved says so.
// ============================================================

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  newKeyPair,
  openSafetyMarks,
  safetyNumber,
  sealSafetyMarks,
} from '@seasonal-entertainment/shared/crypto.js';
import { installFakeSocket } from '../test/fakeSocket.js';
import { mockApi, signedIn } from '../test/mockApi.js';
import { directPage, openDirect } from '../test/openDirect.jsx';
import { showDirect } from './directView.js';

const MIA = { id: 1, username: 'mia', role: 'member' };
const ZOE = { id: 8, username: 'zoe', role: 'member' };
const NOTICE = "zoe's security key changed — verify the safety number again";
let mia;
let zoe;
let sealedMarks; // the blob the fake server keeps for the signed-in member
let saveStatus; // the status of saving a mark

installFakeSocket();
beforeEach(async () => {
  localStorage.clear();
  sealedMarks = null;
  saveStatus = 200;
  act(() => showDirect(null));
  [mia, zoe] = [await newKeyPair(), await newKeyPair()];
});

// me (with my key pair) opens the conversation with partner, whose current key is given.
async function openAs(me, myPair, partner, partnerKey) {
  mockApi({
    ...signedIn(me),
    [`GET /chat/direct/${partner.id}`]: directPage(partner, partnerKey),
    [`POST /chat/direct/${partner.id}/read`]: { body: { ok: true } },
    'GET /keys/safety-marks': () => ({ body: { ok: true, sealed: sealedMarks } }),
    'PUT /keys/safety-marks': ({ sealed }) => {
      if (saveStatus === 200) sealedMarks = sealed;
      return { status: saveStatus, body: { ok: saveStatus === 200 } };
    },
  });
  const view = openDirect(partner, myPair.privateKey);
  await screen.findByRole('list', { name: `Private messages with ${partner.username}` });
  return view;
}

// Opens "…" → "Verify safety number" and reads the groups shown.
async function readNumber(partnerName) {
  fireEvent.click(
    await screen.findByRole('button', { name: `Actions for the conversation with ${partnerName}` })
  );
  fireEvent.click(screen.getByRole('menuitem', { name: 'Verify safety number' }));
  const dialog = screen.getByRole('dialog', { name: `Safety number with ${partnerName}` });
  const list = await within(dialog).findByRole('list', { name: 'Safety number' });
  return {
    dialog,
    groups: within(list)
      .getAllByRole('listitem')
      .map((li) => li.textContent),
  };
}

describe('safety numbers', () => {
  it('both members see the same 12 groups of 5 digits', async () => {
    const miaView = await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    const miaSees = (await readNumber('zoe')).groups;
    miaView.unmount();
    await openAs(ZOE, zoe, MIA, { keyId: 1, publicKey: mia.publicKey });
    const zoeSees = (await readNumber('mia')).groups;
    expect(miaSees).toEqual(zoeSees);
    expect(miaSees).toHaveLength(12);
    expect(miaSees.every((g) => /^\d{5}$/.test(g))).toBe(true);
    expect(miaSees).toEqual(await safetyNumber(mia.publicKey, zoe.publicKey));
  });

  it("a new key of the partner's gives another number", async () => {
    const first = await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    const before = (await readNumber('zoe')).groups;
    first.unmount();
    const zoeNew = await newKeyPair();
    await openAs(MIA, mia, ZOE, { keyId: 10, publicKey: zoeNew.publicKey });
    expect((await readNumber('zoe')).groups).not.toEqual(before);
  });

  it('marking it verified shows the badge and holds on another device and after logging in again', async () => {
    const view = await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    const { dialog } = await readNumber('zoe');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as verified' }));
    expect(await within(dialog).findByText('Verified.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.getByText('Verified')).toBeInTheDocument();
    view.unmount();
    // The server holds it sealed: nothing readable, and nothing is kept in this browser.
    expect(sealedMarks).not.toMatch(/\d{5}/);
    expect(JSON.stringify(localStorage)).not.toMatch(/\d{5} \d{5}/);
    expect(Object.keys(localStorage).some((k) => k.startsWith('se.dm.verified.'))).toBe(false);
    // The same member on another device, or after logging out and in: the browser's storage is
    // empty, the mark is still there.
    localStorage.clear();
    await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    expect(await screen.findByText('Verified')).toBeInTheDocument();
  });

  it('removing the mark removes it on the server', async () => {
    await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    const { dialog } = await readNumber('zoe');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as verified' }));
    fireEvent.click(
      await within(dialog).findByRole('button', { name: 'Remove the verified mark' })
    );
    expect(await within(dialog).findByRole('button', { name: 'Mark as verified' })).toBeEnabled();
    expect(await openSafetyMarks(sealedMarks, mia.privateKey)).toEqual({});
  });

  it('a blob that was changed, or made for another key, reads as no marks', async () => {
    const number = (await safetyNumber(mia.publicKey, zoe.publicKey)).join(' ');
    sealedMarks = await sealSafetyMarks({ [ZOE.id]: number }, mia.privateKey);
    const view = await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    expect(await screen.findByText('Verified')).toBeInTheDocument();
    view.unmount();
    // Changed: one character of the blob differs.
    const at = sealedMarks.length - 5;
    sealedMarks =
      sealedMarks.slice(0, at) + (sealedMarks[at] === 'A' ? 'B' : 'A') + sealedMarks.slice(at + 1);
    const changed = await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    await readNumber('zoe');
    expect(screen.queryByText('Verified')).toBeNull();
    changed.unmount();
    // Sealed with the member's old key (they started over): unreadable now.
    sealedMarks = await sealSafetyMarks({ [ZOE.id]: number }, (await newKeyPair()).privateKey);
    await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    await readNumber('zoe');
    expect(screen.queryByText('Verified')).toBeNull();
  });

  it('says so when the mark could not be saved', async () => {
    saveStatus = 500;
    await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    const { dialog } = await readNumber('zoe');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as verified' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('could not be saved');
    expect(within(dialog).queryByText('Verified.')).toBeNull();
  });

  it('a changed partner key: the notice, the mark removed, sending still possible', async () => {
    const first = await openAs(MIA, mia, ZOE, { keyId: 9, publicKey: zoe.publicKey });
    const { dialog } = await readNumber('zoe');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as verified' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(NOTICE)).toBeNull();
    first.unmount();

    const zoeNew = await newKeyPair();
    await openAs(MIA, mia, ZOE, { keyId: 10, publicKey: zoeNew.publicKey });
    expect(await screen.findByRole('status')).toHaveTextContent(NOTICE);
    expect(screen.queryByText('Verified')).toBeNull();
    await waitFor(async () =>
      expect(await openSafetyMarks(sealedMarks, mia.privateKey)).toEqual({})
    );
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });
});
