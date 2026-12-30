// ============================================================
// File:        crypto.test.js
// Path:        shared/crypto.test.js
// Project:     Seasonal Entertainment
// Description: Guards the project's one crypto helper and the shape checks: the key split is
//              deterministic per password and salt and gives two different keys; seals open
//              only with their key and never repeat a nonce; recovery codes have their grouped
//              format and are typed back in any case; direct messages open for both sides and
//              for nobody else; the safety number is the same on both sides, has 12 groups of
//              5 digits and changes when either key changes; a public key follows from its
//              private key; the sealed safety marks open only with their own private key and are
//              refused when changed.
// ============================================================

import sodiumModule from 'libsodium-wrappers-sumo';
import { describe, expect, it } from 'vitest';
import {
  decryptDirect,
  decryptFile,
  deriveAccountKeys,
  deriveRecoveryKey,
  encryptDirect,
  encryptFile,
  handoverCode,
  newKeyPair,
  newRecoveryCode,
  newSalt,
  normaliseRecoveryCode,
  openFromDevice,
  openSafetyMarks,
  openSealed,
  publicKeyOf,
  safetyNumber,
  sealBytes,
  sealForDevice,
  sealSafetyMarks,
} from './crypto.js';
import {
  DEVICE_SEALED_BYTES,
  FILE_CHUNK,
  MIN_ENCRYPTED_BYTES,
  STREAM_HEADER_BYTES,
  STREAM_TAG_BYTES,
  base64Length,
  boundedBase64,
  encryptedSize,
  exactBytes,
} from './cryptoFormat.js';

const SALT = 'AAECAwQFBgcICQoLDA0ODw==';
// Shared code has no Buffer (it runs in browsers too): libsodium's own base64.
const sodium = sodiumModule.default ?? sodiumModule;
const b64 = (bytes) => sodium.to_base64(bytes, sodium.base64_variants.ORIGINAL);

describe('login key split', () => {
  it('follows the documented recipe exactly (docs/AUTH.md)', async () => {
    // Recomputed straight from libsodium: Argon2id with the interactive limits, then the KDF
    // with ids 1 and 2 and the contexts "se-auth" / "se-wrap" as C strings (NUL-terminated).
    await sodium.ready;
    const master = sodium.crypto_pwhash(
      32,
      'correct-horse-1',
      sodium.from_base64(SALT, sodium.base64_variants.ORIGINAL),
      sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
      sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
      sodium.crypto_pwhash_ALG_ARGON2ID13
    );
    const sub = (id, context) =>
      b64(sodium.crypto_kdf_derive_from_key(32, id, `${context}\0`, master));
    const keys = await deriveAccountKeys('correct-horse-1', SALT);
    expect(keys.authKey).toBe(sub(1, 'se-auth'));
    expect(b64(keys.wrapKey)).toBe(sub(2, 'se-wrap'));
  });

  it('is deterministic per password and salt, with two different keys', async () => {
    const a = await deriveAccountKeys('correct-horse-1', SALT);
    const b = await deriveAccountKeys('correct-horse-1', SALT);
    expect(a.authKey).toBe(b.authKey);
    expect(base64Length(a.authKey)).toBe(32);
    expect(a.wrapKey).toEqual(b.wrapKey);
    expect(b64(a.wrapKey)).not.toBe(a.authKey);
    const other = await deriveAccountKeys('correct-horse-2', SALT);
    expect(other.authKey).not.toBe(a.authKey);
    const salted = await deriveAccountKeys('correct-horse-1', await newSalt());
    expect(salted.authKey).not.toBe(a.authKey);
  });

  it('makes 16-byte random salts', async () => {
    const [x, y] = [await newSalt(), await newSalt()];
    expect(base64Length(x)).toBe(16);
    expect(x).not.toBe(y);
  });
});

describe('seals', () => {
  it('open with their key only, with a fresh nonce every time', async () => {
    const { wrapKey } = await deriveAccountKeys('correct-horse-1', SALT);
    const { wrapKey: wrong } = await deriveAccountKeys('wrong-horse-1', SALT);
    const secret = new Uint8Array([1, 2, 3, 4]);
    const sealed = await sealBytes(secret, wrapKey);
    expect(await openSealed(sealed, wrapKey)).toEqual(secret);
    expect(await openSealed(sealed, wrong)).toBeNull();
    expect(await openSealed('not base64!', wrapKey)).toBeNull();
    expect(await sealBytes(secret, wrapKey)).not.toBe(sealed);
  });
});

describe('recovery codes', () => {
  it('are six groups of five and are typed back in any case', async () => {
    const code = await newRecoveryCode();
    expect(code).toMatch(/^([A-HJKMNP-Z2-9]{5}-){5}[A-HJKMNP-Z2-9]{5}$/);
    expect(await newRecoveryCode()).not.toBe(code);
    const typed = ` ${code.toLowerCase().replaceAll('-', ' ')} `;
    expect(normaliseRecoveryCode(typed)).toBe(code.replaceAll('-', ''));
    const key = await deriveRecoveryKey(code, SALT);
    expect(await deriveRecoveryKey(typed, SALT)).toEqual(key);
  });
});

describe('direct messages', () => {
  it('open for sender and recipient, and for nobody else', async () => {
    const [anna, ben, eve] = [await newKeyPair(), await newKeyPair(), await newKeyPair()];
    const payload = { text: 'secret-canary-123' };
    const sent = await encryptDirect(payload, ben.publicKey, anna.privateKey);
    expect(base64Length(sent.nonce)).toBe(24);
    expect(sent.ciphertext).not.toContain('secret');
    expect(await decryptDirect(sent, anna.publicKey, ben.privateKey)).toEqual(payload);
    expect(await decryptDirect(sent, ben.publicKey, anna.privateKey)).toEqual(payload);
    expect(await decryptDirect(sent, anna.publicKey, eve.privateKey)).toBeNull();
    const again = await encryptDirect(payload, ben.publicKey, anna.privateKey);
    expect(again.nonce).not.toBe(sent.nonce);
  });
});

describe('files in direct messages', () => {
  const bytes = (n) => Uint8Array.from({ length: n }, (_, i) => (i * 7) % 256);

  it.each([0, 10, FILE_CHUNK, FILE_CHUNK * 3 + 5])('%i bytes come back as they were', async (n) => {
    const file = bytes(n);
    const { key, data } = await encryptFile(file);
    expect(data.length).toBeGreaterThan(n);
    expect(await decryptFile(data, key)).toEqual(file);
  });

  // The server checks uploads against these numbers (directFiles/routes.js).
  it("the sizes the server relies on are libsodium's and what encryptFile makes", async () => {
    await sodium.ready;
    expect(STREAM_HEADER_BYTES).toBe(sodium.crypto_secretstream_xchacha20poly1305_HEADERBYTES);
    expect(STREAM_TAG_BYTES).toBe(sodium.crypto_secretstream_xchacha20poly1305_ABYTES);
    expect((await encryptFile(bytes(0))).data.length).toBe(MIN_ENCRYPTED_BYTES);
    for (const n of [1, FILE_CHUNK - 1, FILE_CHUNK, FILE_CHUNK + 1, FILE_CHUNK * 3 + 5]) {
      expect((await encryptFile(bytes(n))).data.length).toBe(encryptedSize(n));
    }
  });

  it('a fresh key per file; a wrong key, a changed byte or a cut-off end opens nothing', async () => {
    const file = bytes(FILE_CHUNK * 2 + 1);
    const one = await encryptFile(file);
    const two = await encryptFile(file);
    expect(one.key).not.toBe(two.key);
    expect(await decryptFile(one.data, two.key)).toBeNull();
    const changed = one.data.slice();
    changed[100] ^= 1;
    expect(await decryptFile(changed, one.key)).toBeNull();
    const cut = one.data.slice(0, one.data.length - 10);
    expect(await decryptFile(cut, one.key)).toBeNull();
    // Whole chunks dropped from the end: the stream no longer ends with its final chunk.
    expect(await decryptFile(one.data.slice(0, encryptedSize(FILE_CHUNK)), one.key)).toBeNull();
  });
});

describe('handing the key to a new device', () => {
  it('the sealed key opens only with the device key; the code follows the device key', async () => {
    const member = await newKeyPair();
    const device = await newKeyPair();
    const other = await newKeyPair();
    const sealed = await sealForDevice(member.privateKey, device.publicKey);
    expect(base64Length(sealed)).toBe(DEVICE_SEALED_BYTES);
    expect(await openFromDevice(sealed, device)).toEqual(member.privateKey);
    expect(await openFromDevice(sealed, other)).toBeNull();
    const code = await handoverCode(device.publicKey);
    expect(code).toMatch(/^\d{3} \d{3}$/);
    expect(await handoverCode(device.publicKey)).toBe(code);
    expect(await handoverCode(other.publicKey)).not.toBe(code);
  });
});

describe('safety numbers', () => {
  it('are the same on both sides: 12 groups of 5 digits', async () => {
    const [anna, ben] = [await newKeyPair(), await newKeyPair()];
    const annaSees = await safetyNumber(anna.publicKey, ben.publicKey);
    const benSees = await safetyNumber(ben.publicKey, anna.publicKey);
    expect(annaSees).toEqual(benSees);
    expect(annaSees).toHaveLength(12);
    for (const group of annaSees) expect(group).toMatch(/^\d{5}$/);
  });

  it('and the handover code are fixed by the keys: known answers, so the byte slicing cannot drift', async () => {
    const key = (start) =>
      btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => start + i)));
    // BLAKE2b with a 16-byte output, first 5 bytes: worked out apart from libsodium (Python's
    // hashlib.blake2b(bytes(range(1, 33)), digest_size=16)).
    expect(await handoverCode(key(1))).toBe('078 891');
    expect(await safetyNumber(key(1), key(101))).toEqual([
      '91281',
      '81971',
      '62394',
      '42569',
      '01751',
      '21586',
      '73112',
      '83550',
      '95385',
      '33471',
      '41984',
      '97574',
    ]);
  });

  it("change when either member's key changes", async () => {
    const [anna, ben, annaNew, benNew] = await Promise.all([1, 2, 3, 4].map(() => newKeyPair()));
    const before = await safetyNumber(anna.publicKey, ben.publicKey);
    expect(await safetyNumber(annaNew.publicKey, ben.publicKey)).not.toEqual(before);
    expect(await safetyNumber(anna.publicKey, benNew.publicKey)).not.toEqual(before);
  });

  it('use the public key that belongs to the private key', async () => {
    const anna = await newKeyPair();
    expect(await publicKeyOf(anna.privateKey)).toBe(anna.publicKey);
  });
});

describe('sealed safety marks', () => {
  const marks = { 8: '11111 22222', 9: '33333 44444' };

  it('make a round trip with the same private key, and never repeat a nonce', async () => {
    const anna = await newKeyPair();
    const sealed = await sealSafetyMarks(marks, anna.privateKey);
    expect(await openSafetyMarks(sealed, anna.privateKey)).toEqual(marks);
    expect(await sealSafetyMarks(marks, anna.privateKey)).not.toBe(sealed);
    expect(sealed).not.toContain('11111');
  });

  it('open for no other private key', async () => {
    const [anna, ben] = await Promise.all([newKeyPair(), newKeyPair()]);
    const sealed = await sealSafetyMarks(marks, anna.privateKey);
    expect(await openSafetyMarks(sealed, ben.privateKey)).toBeNull();
  });

  it('are refused when the blob was changed or is not a map of strings', async () => {
    const anna = await newKeyPair();
    const sealed = await sealSafetyMarks(marks, anna.privateKey);
    const bytes = sodium.from_base64(sealed, sodium.base64_variants.ORIGINAL);
    bytes[bytes.length - 1] ^= 1;
    expect(await openSafetyMarks(b64(bytes), anna.privateKey)).toBeNull();
    expect(await openSafetyMarks('not base64 at all', anna.privateKey)).toBeNull();
    expect(
      await openSafetyMarks(await sealSafetyMarks([1], anna.privateKey), anna.privateKey)
    ).toBe(null);
    expect(
      await openSafetyMarks(await sealSafetyMarks({ 8: 5 }, anna.privateKey), anna.privateKey)
    ).toBe(null);
  });
});

describe('shape checks', () => {
  it('accept exact and bounded base64 only', () => {
    expect(base64Length('AAAA')).toBe(3);
    expect(base64Length('AA==')).toBe(1);
    expect(base64Length('AAA')).toBe(-1);
    expect(base64Length('AA*=')).toBe(-1);
    expect(exactBytes('Salt', 16)(SALT)).toBeNull();
    expect(exactBytes('Salt', 16)('AAAA')).toBe('Salt is malformed.');
    expect(boundedBase64('Box', 8)('AAAA')).toBeNull();
    expect(boundedBase64('Box', 3)('AAAA')).toBe('Box is malformed.');
    expect(boundedBase64('Box', 8)('')).toBe('Box is malformed.');
  });
});
