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
#              lines are found and equal the @seasonal/kit pin (2026-12-15); and every image names its
#              registry or the registry variable SE_IMAGE_REGISTRY (2026-12-16). Uses Node to apply the regexes exactly as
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
// @seasonal/kit pin in client/package.json, so a bump cannot leave one behind. A pin on a release
// candidate's commit (before the tag exists) says the version package-lock.json records for the kit
// (this job installs no packages, so node_modules is not there).
const pinned = JSON.parse(readFileSync('client/package.json', 'utf8')).dependencies['@seasonal/kit']
  .split('#')[1];
const kitPin = /^[0-9a-f]{40}$/.test(pinned)
  ? `v${JSON.parse(readFileSync('package-lock.json', 'utf8')).packages['node_modules/@seasonal/kit'].version}`
  : pinned;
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
// Renovate takes a duration or null here; anything else (false, on 2026-12-16) makes it reject the
// whole configuration and open no update PR at all.
const ages = [...config.packageRules, config.vulnerabilityAlerts]
  .filter((r) => 'minimumReleaseAge' in r)
  .map((r) => r.minimumReleaseAge);
check(
  ages.every((a) => a === null || /^\d+ (hour|day|week)s?$/.test(a)),
  `every minimumReleaseAge is a duration or null (${JSON.stringify(ages)})`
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

// Every image says where it comes from: through the registry variable SE_IMAGE_REGISTRY (Docker
// Hub unless it is set; the GitHub workflows set a mirror, because their runners hit Docker Hub's
// anonymous pull limit, decided 2026-12-16) or with an explicit registry host. A bare name would
// be pulled from Docker Hub on the runners too.
const unqualified = [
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
  '.github/workflows/nightly.yml',
].flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  const named = [
    ...text.matchAll(/^\s*(?:image:|FROM|ARG NODE_IMAGE=|[A-Z_]+_IMAGE[=:])[ \t]*["']?([^\s'"]+)/gm),
    ...text.matchAll(
      /(?<![\w./-])((?:library\/)?(?:alpine|caddy|nginx|redis|node|ubuntu)|(?:livekit|coredns|koalaman)\/[a-z-]+)(?=[:@][\dv]|@sha256)/g
    ),
  ].map((m) => m[1]);
  return named
    .filter((n) => !/^(\$\{?SE_IMAGE_REGISTRY\b|[a-z0-9-]+(\.[a-z0-9-]+)+\/|seasonal-|\$\{?[A-Z_]*IMAGE\b)/.test(n))
    .map((n) => `${file}: ${n}`);
});
check(
  unqualified.length === 0,
  `every image names its registry or the registry variable${unqualified.map((n) => `\n     ${n}`).join('')}`
);
check(
  ['ci', 'nightly'].every((w) =>
    /^ {2}SE_IMAGE_REGISTRY: mirror\.gcr\.io$/m.test(readFileSync(`.github/workflows/${w}.yml`, 'utf8'))
  ),
  'the workflows that pull images set the registry mirror'
);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
EOF
