// ============================================================
// File:        securityHeaders.test.js
// Path:        server/test/securityHeaders.test.js
// Project:     Seasonal Entertainment
// Description: Guards the security headers on API and page responses (HSTS's value among
//              them: the site's proxies send the same one for the games' routes), who may frame what
//              (frame-ancestors 'self' for the embedded chat under /embed/ only, 'none'
//              elsewhere), the client-route fallback that serves index.html for deep links, and
//              the caching of the built client: hashed assets/ for a year, the rest checked, the
//              bot pages' theme stylesheet (/bot-admin-theme.css) with no-cache.
// ============================================================

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeTestApp } from './helpers/testApp.js';

let t;
let clientDist;
beforeEach(() => {
  clientDist = mkdtempSync(path.join(tmpdir(), 'se-dist-'));
  writeFileSync(path.join(clientDist, 'index.html'), '<!doctype html><title>shell</title>');
  t = makeTestApp({ clientDist });
});
afterEach(() => {
  t.close();
  rmSync(clientDist, { recursive: true, force: true });
});

describe('security headers', () => {
  it('sends a strict Content-Security-Policy and the usual hardening headers', async () => {
    const res = await t.client().get('/api/health');
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain("default-src 'self'");
    // Scripts from this origin and WebAssembly (libsodium), nothing else: no JavaScript eval.
    const scriptSrc = csp.split(';').find((d) => d.trim().startsWith('script-src'));
    expect(scriptSrc.trim().split(/\s+/)).toEqual(['script-src', "'self'", "'wasm-unsafe-eval'"]);
    // Pictures in direct messages are decrypted in the browser and shown from blob: addresses, and
    // so are voice messages (and the recording just made); nothing else may use blob:
    // (directPicture.spec.js and voice.spec.js show them in a real browser).
    const directive = (name) =>
      csp
        .split(';')
        .map((d) => d.trim().split(/\s+/))
        .find(([n]) => n === name);
    expect(directive('img-src')).toEqual(['img-src', "'self'", 'data:', 'blob:']);
    expect(directive('media-src')).toEqual(['media-src', "'self'", 'blob:']);
    expect(csp.match(/blob:/g)).toHaveLength(2);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('same-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
    // HSTS as the proxies send it for the games' routes too (HSTS_VALUE in
    // deploy/install/lib/nginx.sh, the Caddyfile; deploy/test/games.test.sh): helmet's default.
    expect(res.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
  });

  it('sends them on page responses too', async () => {
    const res = await t.client().get('/events');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });
});

describe('framing (frame-ancestors per route)', () => {
  const ancestors = async (url) => {
    const csp = (await t.client().get(url)).headers['content-security-policy'];
    return csp
      .split(';')
      .find((d) => d.trim().startsWith('frame-ancestors'))
      .trim();
  };

  it("lets only this site's own pages frame the embedded chat", async () => {
    const res = await t.client().get('/embed/chat?room=general&theme=dark');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>shell</title>');
    expect(await ancestors('/embed/chat?room=general')).toBe("frame-ancestors 'self'");
    // Otherwise the same policy as every page.
    const embed = res.headers['content-security-policy'].replace(/frame-ancestors [^;]+/, '');
    const page = (await t.client().get('/events')).headers['content-security-policy'];
    expect(embed).toBe(page.replace(/frame-ancestors [^;]+/, ''));
  });

  it('frames nothing else: pages, look-alike paths and the API stay unframeable', async () => {
    for (const url of ['/', '/chat', '/events', '/embedded', '/embed', '/api/health']) {
      expect(await ancestors(url)).toBe("frame-ancestors 'none'");
    }
  });
});

describe('client-route fallback', () => {
  it('serves index.html for a client route', async () => {
    const res = await t.client().get('/info/faq');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>shell</title>');
  });

  it('never serves the page for an unknown API path', async () => {
    const res = await t.client().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ ok: false, error: 'not_found' });
  });
});

describe('caching of the built client', () => {
  it('keeps hashed assets for a year; the page itself is checked on every visit', async () => {
    mkdirSync(path.join(clientDist, 'assets'));
    writeFileSync(path.join(clientDist, 'assets', 'index-Ab12Cd34.js'), 'export {};');
    const asset = await t.client().get('/assets/index-Ab12Cd34.js');
    expect(asset.status).toBe(200);
    expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    const page = await t.client().get('/events');
    expect(page.headers['cache-control']).not.toContain('immutable');
  });

  it('the theme stylesheet of the bot pages has a fixed name and is checked on every use', async () => {
    writeFileSync(path.join(clientDist, 'bot-admin-theme.css'), ':root {}');
    const res = await t.client().get('/bot-admin-theme.css');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/css');
    expect(res.headers['cache-control']).toBe('no-cache');
  });
});
