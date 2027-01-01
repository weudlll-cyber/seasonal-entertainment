// ============================================================
// File:        requestLog.test.js
// Path:        server/test/requestLog.test.js
// Project:     Seasonal Entertainment
// Description: The request line of the browser tests' server (http/requestLog.js): off unless
//              E2E_REQUEST_LOG is true and never in production; when on, one line as a request
//              arrives and one as it is answered, with the path and never the query.
// ============================================================

import { afterEach, describe, expect, it, vi } from 'vitest';
import { readConfig } from '../src/config.js';
import {
  PRODUCTION_ENV,
  TEST_RECOVERY_CODE_KEY,
  TEST_SECRET_KEY,
  makeTestApp,
} from './helpers/testApp.js';

const DEV = {
  SESSION_SECRET: 'test-secret',
  SECRET_ENCRYPTION_KEY: TEST_SECRET_KEY,
  RECOVERY_CODE_KEY: TEST_RECOVERY_CODE_KEY,
};

describe('the switch', () => {
  it('is off by default and on with E2E_REQUEST_LOG', () => {
    expect(readConfig(DEV).requestLog).toBe(false);
    expect(readConfig({ ...DEV, E2E_REQUEST_LOG: 'true' }).requestLog).toBe(true);
  });

  it('is never on in production', () => {
    expect(readConfig({ ...PRODUCTION_ENV, E2E_REQUEST_LOG: 'true' }).requestLog).toBe(false);
  });
});

describe('the lines', () => {
  const lines = [];
  afterEach(() => {
    vi.restoreAllMocks();
    lines.length = 0;
  });

  async function get(requestLog) {
    vi.spyOn(console, 'log').mockImplementation((line) => lines.push(line));
    const t = makeTestApp({ requestLog });
    try {
      await t.client().get('/api/health?token=secret-value');
    } finally {
      t.close();
    }
  }

  it('write the arrival and the answer, without the query', async () => {
    await get(true);
    expect(lines[0]).toBe('[request] GET /api/health');
    expect(lines[1]).toMatch(/^\[request\] GET \/api\/health 200 \d+ ms$/);
    expect(lines.join('\n')).not.toContain('secret-value');
  });

  it('write nothing while it is off', async () => {
    await get(false);
    expect(lines).toEqual([]);
  });
});
