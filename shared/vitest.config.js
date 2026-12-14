// ============================================================
// File:        vitest.config.js
// Path:        shared/vitest.config.js
// Project:     Seasonal Entertainment
// Description: Test settings of the shared workspace.
// ============================================================

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // As in the server and the client: the crypto tests derive keys with Argon2id, which alone
    // takes longer than the 5 s default on a heavily loaded machine.
    testTimeout: 45_000,
  },
});
