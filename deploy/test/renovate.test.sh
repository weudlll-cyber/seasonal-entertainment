#!/bin/bash
# ============================================================
# File:        renovate.test.sh
# Path:        deploy/test/renovate.test.sh
# Project:     Seasonal Entertainment
# Description: Tests of the Renovate configuration (renovate.json; docs/DEPLOYMENT.md, "Dependency
#              updates"): its two regex managers still find the pins they are written for (the
#              CI's scanner images with tag and digest, the shellcheck image, the LiveKit binary's
#              version), so a reworded line cannot silently drop out of the updates; and the
#              LiveKit binary of the browser tests is the same version as the server image in
#              deploy/calls, as the "LiveKit server" group keeps them; and the binary's PR carries
#              the note to update its checksums and docs by hand; and vitest and
#              @vitest/coverage-v8 have one version in every package.json (two copies in one run
#              broke a client test, PR #84, 2026-11-23); and engines.node is the supported range,
#              which Renovate neither pins nor bumps; and the nightly workflows' kit version
#              lines are found and equal the @seasonal/kit pin (2026-12-15); and no image is pulled
#              from Docker Hub itself (2026-12-16). Uses Node to apply the regexes exactly as
#              written. Plain checks, no framework.
#              Run: bash deploy/test/renovate.test.sh; CI runs it. Exit code 1 on any failure.
# ============================================================

set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT" || exit 1

node --input-type=module - <<'EOF'
import { readFileSync, readdirSync } from 'node:fs';

const config = JSON.parse(readFileSync('renovate.json', 'utf8'));
let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures += 1;
};

// The files a manager reads ("/regex/" patterns), and every match of its matchStrings in them.
function matches(manager) {
  const patterns = manager.managerFilePatterns.map((p) => new RegExp(p.slice(1, -1)));
  const files = [
    ...readdirSync('.github/workflows').map((f) => `.github/workflows/${f}`),
    'scripts/calls-binary.mjs',
    '.dependency-cruiser.cjs',
  ].filter((file) => patterns.some((p) => p.test(file)));
  return files.flatMap((file) =>
    manager.matchStrings.flatMap((s) =>
      [...readFileSync(file, 'utf8').matchAll(new RegExp(s, 'g'))].map((m) => m.groups)
    )
  );
}

const [images] = config.customManagers;
const manager = (file) => config.customManagers.find((m) => m.managerFilePatterns.some((p) => p.includes(file)));
const livekit = manager('calls-binary');
const kit = manager('dependency-cruiser');
const found = matches(images);
for (const name of ['ghcr.io/gitleaks/gitleaks', 'ghcr.io/google/osv-scanner']) {
  const pin = found.find((g) => g.depName === name);
  check(Boolean(pin?.currentValue && pin?.currentDigest), `${name}: tag and digest found`);
}
check(
  found.some((g) => g.depName === 'koalaman/shellcheck' && g.currentValue),
  'koalaman/shellcheck: tag found'
);

const [binary] = matches(livekit);
check(Boolean(binary?.currentValue), `LiveKit binary version found (${binary?.currentValue})`);
const server = readFileSync('deploy/calls/docker-compose.yml', 'utf8').match(
  /livekit\/livekit-server:v([0-9.]+)@/
)?.[1];
check(binary?.currentValue === server, `the binary and the server image agree (${server})`);
check(
  config.packageRules.some(
    (r) =>
      r.groupName === 'LiveKit server' &&
      r.matchPackageNames.includes('livekit/livekit') &&
      r.matchPackageNames.some((n) => n.includes('livekit-server'))
  ),
  'the LiveKit binary and server image are one group'
);
// Renovate bumps only LIVEKIT_VERSION; the checksums and docs stay by hand (PR #85).
check(
  config.packageRules.some(
    (r) =>
      r.matchPackageNames?.includes('livekit/livekit') &&
      r.matchFileNames?.includes('scripts/calls-binary.mjs') &&
      r.prBodyNotes?.some((n) => n.includes('checksums.txt'))
  ),
  "the LiveKit binary's PR asks for its checksums and docs"
);
// The nightly workflows follow the kit version master uses (decided 2026-12-15): every
// "Source: seasonal-kit docs/templates/... (vX)" line is found, and all say the version of the
// @seasonal/kit pin in client/package.json, so a bump cannot leave one behind.
const kitPin = JSON.parse(readFileSync('client/package.json', 'utf8')).dependencies['@seasonal/kit']
  .split('#')[1];
const sources = matches(kit);
check(sources.length >= 4, `the kit pins of the nightly workflows are found (${sources.length})`);
check(
  sources.every((s) => s.currentValue === kitPin),
  `every nightly workflow follows the kit version of the package pin (${kitPin})`
);
check(
  config.packageRules.some(
    (r) =>
      r.groupName === 'seasonal-kit' &&
      ['@seasonal/kit', 'weudlll-cyber/seasonal-kit'].every((n) => r.matchPackageNames.includes(n))
  ),
  'the kit package and the workflows pins are one group'
);
// vitest and its coverage plugin must move together: different pins install a second vitest,
// which jest-dom then loads instead of the tests' own; a client test failed that way (PR #84).
const vitestPins = ['package.json', 'client/package.json', 'server/package.json'].flatMap((f) => {
  const { dependencies = {}, devDependencies = {} } = JSON.parse(readFileSync(f, 'utf8'));
  const deps = { ...dependencies, ...devDependencies };
  return ['vitest', '@vitest/coverage-v8'].filter((n) => deps[n]).map((n) => deps[n]);
});
check(
  vitestPins.length >= 2 && new Set(vitestPins).size === 1,
  `vitest and @vitest/coverage-v8 have one version (${[...new Set(vitestPins)].join(', ')})`
);
// engines.node states what the site supports, a range. "rangeStrategy: pin" turned it into one
// version nothing runs (the "Pin dependencies" PR, 2026-11-23); Node itself moves in the
// Dockerfile and the CI. 22.22.0 is the lowest Node 22 react-router supports (2026-12-01).
const supported = '>=22.22.0 <23 || ^24';
const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
const locked = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages[''];
check(manifest.engines?.node === supported, `package.json engines.node is "${supported}"`);
check(locked.engines?.node === supported, `package-lock.json engines.node is "${supported}"`);
check(
  config.packageRules.some(
    (r) =>
      r.enabled === false &&
      r.matchDepTypes?.includes('engines') &&
      r.matchPackageNames?.includes('node')
  ),
  'Renovate leaves engines.node alone'
);

// No image comes from Docker Hub itself: its anonymous pull limit, counted per shared runner
// address, refused CI's pulls (decided 2026-12-16). Official and vendor images come from
// Google's mirror of it (mirror.gcr.io), with the same tags and digests.
const fromHub = [
  'deploy/site/docker-compose.yml',
  'deploy/calls/docker-compose.yml',
  'deploy/calls/docker-compose.recording.yml',
  'deploy/site/Dockerfile',
  'deploy/test/server.Dockerfile',
  'deploy/test/run.sh',
  'deploy/test/checks.sh',
  'deploy/test/games.test.sh',
  'deploy/calls/loadtest.sh',
  '.github/workflows/ci.yml',
].flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  const named = [
    ...text.matchAll(/^\s*(?:image:|FROM|ARG NODE_IMAGE=|[A-Z_]+_IMAGE[=:])\s*'?([a-z][^\s'"]*)/gm),
    ...text.matchAll(
      /(?<![\w./-])((?:library\/)?(?:alpine|caddy|nginx|redis|node|ubuntu)|(?:livekit|coredns|koalaman)\/[a-z-]+)(?=[:@][\dv]|@sha256)/g
    ),
  ].map((m) => m[1]);
  return named
    .filter((n) => !/^(mirror\.gcr\.io|ghcr\.io)\/|^seasonal-|^\$/.test(n))
    .map((n) => `${file}: ${n}`);
});
check(fromHub.length === 0, `no image is pulled from Docker Hub${fromHub.map((n) => `\n     ${n}`).join('')}`);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
EOF
