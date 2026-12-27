// ============================================================
// File:        loadCrypto.js
// Path:        client/src/api/loadCrypto.js
// Project:     Seasonal Entertainment
// Description: The one lazy loader of shared/crypto.js (libsodium, WebAssembly): the module is
//              fetched when a function of it is first needed, so pages that never encrypt or
//              derive keys do not load it. Named so it does not shadow the browser's global
//              `crypto`.
// ============================================================

export const loadCrypto = () => import('@seasonal-entertainment/shared/crypto.js');
