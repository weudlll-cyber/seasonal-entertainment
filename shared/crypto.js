// ============================================================
// File:        crypto.js
// Path:        shared/crypto.js
// Project:     Seasonal Entertainment
// Description: The one cryptography helper of the project, on libsodium (libsodium-wrappers-sumo,
//              exact version pinned). Used by the browser, the server tests and the scripts; no
//              home-made cryptography anywhere else. Covers: the login key split (password ->
//              Argon2id master key -> auth key + wrapping key), sealing a private key, the optional
//              recovery code, encrypting direct messages (crypto_box), files in direct messages
//              (crypto_secretstream, chunked, a fresh key per file), handing the private key to a
//              new device of the same member (crypto_box_seal to that device's one-time key, with a
//              6-digit code both screens show; docs/AUTH.md), the safety number two members
//              compare to check their keys, and the sealed blob of the numbers a member marked as
//              verified (docs/CHAT.md). Binary values travel as standard base64 (with padding).
// ============================================================

import sodiumModule from 'libsodium-wrappers-sumo';
import { FILE_CHUNK, KEY_BYTES, SALT_BYTES } from './cryptoFormat.js';

// The package is CommonJS: its types have no `default`, a bundler may add one.
const sodium = /** @type {any} */ (sodiumModule).default ?? sodiumModule;
// libsodium's KDF context is exactly 8 bytes: "se-auth" and "se-wrap" as C strings, i.e. with
// their terminating NUL byte.
const AUTH_CONTEXT = 'se-auth\0';
const WRAP_CONTEXT = 'se-wrap\0';
const MARKS_CONTEXT = 'se-marks'; // exactly 8 bytes
// Recovery code: 6 groups of 5 characters from an alphabet without look-alikes (0/O, 1/I/L):
// 30 characters, each one of 31 chosen uniformly: about 148.6 bits of randomness.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_GROUPS = 6;
const CODE_GROUP_LENGTH = 5;
// Safety number: 12 groups of 5 digits, each from 5 bytes of the hash (GROUP_BYTES: 2^40 is far
// above 10^5, so the digits are as good as uniform). The handover code reads 5 bytes of its hash.
const SAFETY_GROUPS = 12;
const SAFETY_DIGITS = 5;
const GROUP_BYTES = 5;
// generichash's output length: at least GROUP_BYTES, and libsodium's own least, 16 (libsodium
// 0.9 refuses less; 0.8 gave 8 and another code for the same key).
const HANDOVER_HASH_BYTES = 16;

// Every function waits for the WebAssembly module itself, so callers never have to.
const ready = () => sodium.ready;
const b64 = (bytes) => sodium.to_base64(bytes, sodium.base64_variants.ORIGINAL);
const unb64 = (text) => sodium.from_base64(text, sodium.base64_variants.ORIGINAL);

// Argon2id with the interactive limits (about 64 MiB of memory per derivation).
function pwhash(secret, saltBase64) {
  return sodium.crypto_pwhash(
    KEY_BYTES,
    secret,
    unb64(saltBase64),
    sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_ALG_ARGON2ID13
  );
}

// A new random salt for an account's password or a recovery code.
export async function newSalt() {
  await ready();
  return b64(sodium.randombytes_buf(SALT_BYTES));
}

// The login key split. Only authKey (base64) ever goes to the server; wrapKey stays in the
// browser and seals the private key. The password and the master key are never kept.
export async function deriveAccountKeys(password, saltBase64) {
  await ready();
  const master = pwhash(password, saltBase64);
  const authKey = sodium.crypto_kdf_derive_from_key(KEY_BYTES, 1, AUTH_CONTEXT, master);
  const wrapKey = sodium.crypto_kdf_derive_from_key(KEY_BYTES, 2, WRAP_CONTEXT, master);
  sodium.memzero(master);
  return { authKey: b64(authKey), wrapKey };
}

// secretbox of bytes (or a string, which libsodium encodes) with a fresh random nonce; the result
// is base64(nonce + ciphertext).
export async function sealBytes(bytes, key) {
  await ready();
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const box = sodium.crypto_secretbox_easy(bytes, nonce, key);
  const out = new Uint8Array(nonce.length + box.length);
  out.set(nonce);
  out.set(box, nonce.length);
  return b64(out);
}

// The bytes, or null when the key does not open the seal (or the seal is malformed).
export async function openSealed(sealedBase64, key) {
  await ready();
  try {
    const all = unb64(sealedBase64);
    const nonce = all.subarray(0, sodium.crypto_secretbox_NONCEBYTES);
    const box = all.subarray(sodium.crypto_secretbox_NONCEBYTES);
    return sodium.crypto_secretbox_open_easy(box, nonce, key);
  } catch {
    return null;
  }
}

// An X25519 key pair for direct messages: the public key as base64, the private key as bytes.
export async function newKeyPair() {
  await ready();
  const pair = sodium.crypto_box_keypair();
  return { publicKey: b64(pair.publicKey), privateKey: pair.privateKey };
}

export async function newRecoveryCode() {
  await ready();
  const groups = [];
  for (let g = 0; g < CODE_GROUPS; g += 1) {
    let group = '';
    for (let i = 0; i < CODE_GROUP_LENGTH; i += 1) {
      group += CODE_ALPHABET[sodium.randombytes_uniform(CODE_ALPHABET.length)];
    }
    groups.push(group);
  }
  return groups.join('-');
}

// Typed back by a person: case, spaces and hyphens do not matter.
export const normaliseRecoveryCode = (code) => String(code).toUpperCase().replace(/[\s-]/g, '');

export async function deriveRecoveryKey(code, saltBase64) {
  await ready();
  return pwhash(normaliseRecoveryCode(code), saltBase64);
}

// A direct message: crypto_box_easy of the JSON payload with a fresh random nonce.
export async function encryptDirect(payload, recipientPublicKey, senderPrivateKey) {
  await ready();
  const nonce = sodium.randombytes_buf(sodium.crypto_box_NONCEBYTES);
  const box = sodium.crypto_box_easy(
    JSON.stringify(payload),
    nonce,
    unb64(recipientPublicKey),
    senderPrivateKey
  );
  return { nonce: b64(nonce), ciphertext: b64(box) };
}

// Either side opens it with the other side's public key and its own private key (the box
// key is shared). null when it does not open.
export async function decryptDirect({ nonce, ciphertext }, partnerPublicKey, ownPrivateKey) {
  await ready();
  try {
    const text = sodium.crypto_box_open_easy(
      unb64(ciphertext),
      unb64(nonce),
      unb64(partnerPublicKey),
      ownPrivateKey,
      'text'
    );
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// A file of a direct message: crypto_secretstream_xchacha20poly1305 with a fresh random key,
// in chunks of FILE_CHUNK bytes (the last one tagged FINAL). The result is the stream header
// followed by the encrypted chunks; the key travels inside the encrypted message. FILE_CHUNK and
// the sizes the server checks an upload against are in cryptoFormat.js.

const joinBytes = (parts) => {
  const all = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    all.set(part, offset);
    offset += part.length;
  }
  return all;
};

// bytes: Uint8Array. Returns { key (base64), data (Uint8Array) }.
export async function encryptFile(bytes) {
  await ready();
  const key = sodium.crypto_secretstream_xchacha20poly1305_keygen();
  const { state, header } = sodium.crypto_secretstream_xchacha20poly1305_init_push(key);
  const parts = [header];
  for (let at = 0; at === 0 || at < bytes.length; at += FILE_CHUNK) {
    const last = at + FILE_CHUNK >= bytes.length;
    const tag = last
      ? sodium.crypto_secretstream_xchacha20poly1305_TAG_FINAL
      : sodium.crypto_secretstream_xchacha20poly1305_TAG_MESSAGE;
    parts.push(
      sodium.crypto_secretstream_xchacha20poly1305_push(
        state,
        bytes.subarray(at, at + FILE_CHUNK),
        null,
        tag
      )
    );
  }
  return { key: b64(key), data: joinBytes(parts) };
}

// The file's bytes, or null when the data does not open with the key (changed, cut short, or
// chunks reordered: every chunk is authenticated, and the stream must end with FINAL).
export async function decryptFile(data, keyBase64) {
  await ready();
  try {
    const headerBytes = sodium.crypto_secretstream_xchacha20poly1305_HEADERBYTES;
    const sealed = FILE_CHUNK + sodium.crypto_secretstream_xchacha20poly1305_ABYTES;
    const state = sodium.crypto_secretstream_xchacha20poly1305_init_pull(
      data.subarray(0, headerBytes),
      unb64(keyBase64)
    );
    const parts = [];
    let final = false;
    for (let at = headerBytes; at < data.length; at += sealed) {
      if (final) return null; // data after the end
      // A chunk that does not authenticate: libsodium returns false (or throws).
      const chunk = sodium.crypto_secretstream_xchacha20poly1305_pull(
        state,
        data.subarray(at, at + sealed)
      );
      if (!chunk) return null;
      final = chunk.tag === sodium.crypto_secretstream_xchacha20poly1305_TAG_FINAL;
      parts.push(chunk.message);
    }
    if (!final) return null;
    return joinBytes(parts);
  } catch {
    return null;
  }
}

// Handing the private key to a new device (docs/AUTH.md, "Unlock on another device"). The new
// device makes a one-time key pair (newKeyPair); the code both screens show comes from that
// public key, so a key swapped on the way shows another code.
export async function handoverCode(publicKeyBase64) {
  await ready();
  const hash = sodium.crypto_generichash(HANDOVER_HASH_BYTES, unb64(publicKeyBase64));
  let value = 0;
  for (let i = 0; i < GROUP_BYTES; i += 1) value = value * 256 + hash[i];
  const digits = String(value % 1_000_000).padStart(6, '0');
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
}

// The unlocked device seals its private key to the new device's one-time public key: only
// that device's one-time private key opens it (anonymous sender, crypto_box_seal).
export async function sealForDevice(privateKey, devicePublicKeyBase64) {
  await ready();
  return b64(sodium.crypto_box_seal(privateKey, unb64(devicePublicKeyBase64)));
}

// The new device opens it: the private key's bytes, or null when it does not open.
export async function openFromDevice(sealedBase64, deviceKeyPair) {
  await ready();
  try {
    return sodium.crypto_box_seal_open(
      unb64(sealedBase64),
      unb64(deviceKeyPair.publicKey),
      deviceKeyPair.privateKey
    );
  } catch {
    return null;
  }
}

// One's own public key, from the private key (X25519 scalar multiplication with the base
// point): what the partner sees on their side of the safety number.
export async function publicKeyOf(privateKey) {
  await ready();
  return b64(sodium.crypto_scalarmult_base(privateKey));
}

// The safety number of two members' direct-message keys: the two public keys sorted (so both
// sides get the same number), joined and hashed with BLAKE2b (crypto_generichash, 64 bytes);
// each 5-byte slice of the hash gives one group of 5 digits. 2^40 is far above 10^5, so the
// digits are as good as uniform. Any change of either key changes the number.
export async function safetyNumber(publicKeyA, publicKeyB) {
  await ready();
  const [first, second] = [unb64(publicKeyA), unb64(publicKeyB)].sort((a, b) =>
    sodium.compare(a, b)
  );
  const joined = new Uint8Array(first.length + second.length);
  joined.set(first);
  joined.set(second, first.length);
  const hash = sodium.crypto_generichash(64, joined);
  const groups = [];
  for (let g = 0; g < SAFETY_GROUPS; g += 1) {
    let value = 0;
    for (let i = 0; i < GROUP_BYTES; i += 1) value = value * 256 + hash[g * GROUP_BYTES + i];
    groups.push(String(value % 10 ** SAFETY_DIGITS).padStart(SAFETY_DIGITS, '0'));
  }
  return groups;
}

// The member's verified safety numbers ({ [partnerId]: "12345 …" }) sealed for the server to
// keep: a secretbox key derived from the private key (never sent), so only the member can read
// or change the blob, on every device that has the key. Sealed under a fresh nonce each time.
export async function sealSafetyMarks(marks, privateKey) {
  await ready();
  const key = sodium.crypto_kdf_derive_from_key(KEY_BYTES, 3, MARKS_CONTEXT, privateKey);
  return sealBytes(JSON.stringify(marks), key);
}

// The marks, or null when the blob does not open with this private key (another key, or a
// changed blob) or is not a plain object of strings.
export async function openSafetyMarks(sealedBase64, privateKey) {
  await ready();
  const key = sodium.crypto_kdf_derive_from_key(KEY_BYTES, 3, MARKS_CONTEXT, privateKey);
  const bytes = await openSealed(sealedBase64, key);
  if (!bytes) return null;
  try {
    const marks = JSON.parse(sodium.to_string(bytes));
    const plain = marks && typeof marks === 'object' && !Array.isArray(marks);
    return plain && Object.values(marks).every((v) => typeof v === 'string') ? marks : null;
  } catch {
    return null;
  }
}
