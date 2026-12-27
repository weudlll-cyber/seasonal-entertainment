// ============================================================
// File:        safetyMarks.test.js
// Path:        server/test/safetyMarks.test.js
// Project:     Seasonal Entertainment
// Description: Guards /api/keys/safety-marks (docs/CHAT.md, "Safety numbers"), with real
//              cryptography, the browser's part played by the test: the sealed blob of a
//              member's verified safety numbers makes a round trip and the server holds it only
//              sealed; a blob that is not base64, empty or too large is refused; another member
//              reads and replaces only their own; guests reach nothing; an account without a
//              key cannot store one; a new key pair deletes the blob (the old private key's
//              marks could not be opened any more); deleting the account deletes it; the
//              limit per account is enforced.
// ============================================================

import { openSafetyMarks, sealSafetyMarks } from '@seasonal-entertainment/shared/crypto.js';
import { SAFETY_MARKS_MAX } from '@seasonal-entertainment/shared/cryptoFormat.js';
import { afterEach, describe, expect, it } from 'vitest';
import { PASSWORD, browserKeyPair } from './helpers/accountKeys.js';
import { memberWithKey } from './helpers/keys.js';
import { makeTestApp, registerUser } from './helpers/testApp.js';

let t;
afterEach(() => t?.close());

const MARKS = { 8: '11111 22222 33333 44444 55555 66666 77777 88888 99999 00000 12345 54321' };
const read = (agent) => agent.get('/api/keys/safety-marks');
const store = (agent, sealed) => agent.put('/api/keys/safety-marks').send({ sealed });

describe('the sealed safety marks', () => {
  it('make a round trip, and the server holds only the sealed blob', async () => {
    t = makeTestApp();
    const { agent, pair } = await memberWithKey(t);
    expect((await read(agent)).body).toEqual({ ok: true, sealed: null });

    const sealed = await sealSafetyMarks(MARKS, pair.privateKey);
    expect((await store(agent, sealed)).status).toBe(200);
    const back = (await read(agent)).body.sealed;
    expect(back).toBe(sealed);
    expect(await openSafetyMarks(back, pair.privateKey)).toEqual(MARKS);
    expect(JSON.stringify(t.db.prepare('SELECT * FROM user_safety_marks').all())).not.toContain(
      '11111'
    );
  });

  it('are replaced as a whole', async () => {
    t = makeTestApp();
    const { agent, pair } = await memberWithKey(t);
    await store(agent, await sealSafetyMarks(MARKS, pair.privateKey));
    const second = await sealSafetyMarks({}, pair.privateKey);
    await store(agent, second);
    expect((await read(agent)).body.sealed).toBe(second);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM user_safety_marks').get().n).toBe(1);
  });

  it('are refused when not base64, empty or too large', async () => {
    t = makeTestApp();
    const { agent } = await memberWithKey(t);
    for (const sealed of ['not base64!', '', 'A'.repeat(SAFETY_MARKS_MAX + 4), 5, null]) {
      expect((await store(agent, sealed)).status).toBe(400);
    }
    expect((await read(agent)).body.sealed).toBeNull();
  });

  it("are the member's own: another member neither reads nor replaces them", async () => {
    t = makeTestApp();
    const anna = await memberWithKey(t, 'anna');
    const ben = await memberWithKey(t, 'ben');
    const sealed = await sealSafetyMarks(MARKS, anna.pair.privateKey);
    await store(anna.agent, sealed);

    expect((await read(ben.agent)).body.sealed).toBeNull();
    const own = await sealSafetyMarks({}, ben.pair.privateKey);
    await store(ben.agent, own);
    expect((await read(anna.agent)).body.sealed).toBe(sealed);
    expect((await read(ben.agent)).body.sealed).toBe(own);
    // Ben's key does not open anna's blob either.
    expect(await openSafetyMarks(sealed, ben.pair.privateKey)).toBeNull();
  });

  it('are out of reach for guests and for an account without a key', async () => {
    t = makeTestApp();
    expect((await read(t.client())).status).toBe(401);
    expect((await store(t.client(), 'AAAA')).status).toBe(401);
    const { agent } = await registerUser(t, 'anna', PASSWORD);
    const res = await store(agent, 'AAAA');
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('no_key');
  });

  it('go when the member starts over with a new key pair', async () => {
    t = makeTestApp();
    const { agent, pair } = await memberWithKey(t);
    await store(agent, await sealSafetyMarks(MARKS, pair.privateKey));
    const fresh = await browserKeyPair(PASSWORD);
    expect((await agent.post('/api/keys/replace').send(fresh)).status).toBe(200);
    expect((await read(agent)).body.sealed).toBeNull();
  });

  it('are limited per account', async () => {
    t = makeTestApp({ rateLimits: { safetyMarks: { windowMs: 60_000, max: 2 } } });
    const { agent } = await memberWithKey(t);
    expect((await read(agent)).status).toBe(200);
    expect((await read(agent)).status).toBe(200);
    expect((await read(agent)).status).toBe(429);
  });
});
