// ============================================================
// File:        reviewPictures.test.js
// Path:        server/test/reviewPictures.test.js
// Project:     Seasonal Entertainment
// Description: The review pictures' command line (scripts/pictures/reviewArgs.mjs) and the kit
//              build swap (scripts/pictures/kitBuild.mjs): defaults, window letters, ports that
//              belong to the dev site or browser tests, a missing --out; a kit folder, a link to
//              one and a tarball replace the installed kit, a folder without dist is refused, and
//              the pre-bundled cache of Vite is removed.
// ============================================================

import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { useKit } from '../../scripts/pictures/kitBuild.mjs';
import { parseReviewArgs } from '../../scripts/pictures/reviewArgs.mjs';

describe('parseReviewArgs', () => {
  it('defaults to all screens, all windows and the picture run ports', () => {
    expect(parseReviewArgs(['--out', 'o'])).toEqual({
      kit: undefined,
      screens: [],
      windows: ['a', 'b', 'c', 'd'],
      out: 'o',
      port: 5381,
      ports: [5381, 3801, 7885],
    });
  });

  it('takes named screens, windows, a kit and an own port with its two neighbours', () => {
    const args = parseReviewArgs([
      '--kit',
      'k',
      '--screens',
      'home,embed',
      '--windows',
      'a,c',
      '--out',
      'o',
      '--port',
      '6100',
    ]);
    expect(args).toMatchObject({
      kit: 'k',
      screens: ['home', 'embed'],
      windows: ['a', 'c'],
      ports: [6100, 6101, 6102],
    });
    expect(parseReviewArgs(['--screens', 'all', '--out', 'o']).screens).toEqual([]);
  });

  it.each([
    [['--windows', 'e', '--out', 'o'], /no window "e"/],
    [['--port', '5380', '--out', 'o'], /dev or test port/],
    [['--port', '5389', '--out', 'o'], /dev or test port/],
    [['--port', '80', '--out', 'o'], /1024 to 65535/],
    [['--port', 'x', '--out', 'o'], /1024 to 65535/],
    [['--port', '65534', '--out', 'o'], /1024 to 65535/],
    [['--screens', 'home'], /--out/],
    [['--bogus', 'x', '--out', 'o'], /unknown or incomplete/],
    [['--out'], /unknown or incomplete/],
  ])('refuses %j', (argv, message) => {
    expect(() => parseReviewArgs(argv)).toThrow(message);
  });
});

// What the installed kits' dist/index.js holds before and after the kit is replaced.
const OLD_BUILD = 'old';
const NEW_BUILD = 'new';

describe('useKit', () => {
  const made = [];
  const temp = () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'se-review-test-'));
    made.push(folder);
    return folder;
  };
  afterEach(() => {
    for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  // A checkout with an installed old kit in the root and in client/, and a Vite cache.
  function checkout() {
    const root = temp();
    for (const home of ['node_modules', 'client/node_modules']) {
      const kit = path.join(root, home, '@seasonal', 'kit');
      mkdirSync(path.join(kit, 'dist'), { recursive: true });
      writeFileSync(path.join(kit, 'package.json'), '{"name":"@seasonal/kit","version":"1.0.0"}');
      writeFileSync(path.join(kit, 'dist', 'index.js'), OLD_BUILD);
    }
    mkdirSync(path.join(root, 'client', 'node_modules', '.vite'));
    return root;
  }
  function build(version = '2.0.0') {
    const kit = path.join(temp(), 'kit');
    mkdirSync(path.join(kit, 'dist'), { recursive: true });
    mkdirSync(path.join(kit, 'node_modules', 'other'), { recursive: true });
    writeFileSync(
      path.join(kit, 'package.json'),
      `{"name":"@seasonal/kit","version":"${version}"}`
    );
    writeFileSync(path.join(kit, 'dist', 'index.js'), NEW_BUILD);
    return kit;
  }
  const dist = (root, home) =>
    readFileSync(path.join(root, home, '@seasonal', 'kit', 'dist', 'index.js'), 'utf8');

  it("replaces every installed copy and clears the Vite cache, without the kit's own node_modules", () => {
    const root = checkout();
    const result = useKit(build(), root);
    expect(result.version).toBe('2.0.0');
    expect(result.replaced).toHaveLength(2);
    expect(dist(root, 'node_modules')).toBe(NEW_BUILD);
    expect(dist(root, 'client/node_modules')).toBe(NEW_BUILD);
    expect(existsSync(path.join(root, 'node_modules', '@seasonal', 'kit', 'node_modules'))).toBe(
      false
    );
    expect(existsSync(path.join(root, 'client', 'node_modules', '.vite'))).toBe(false);
  });

  it('follows a link to a kit folder and unpacks a tarball', () => {
    const kit = build('3.0.0');
    const link = path.join(temp(), 'link');
    symlinkSync(kit, link, 'junction');
    expect(useKit(link, checkout()).version).toBe('3.0.0');

    const staged = temp();
    packageFolderFor(kit, staged);
    const tarball = path.join(temp(), 'kit.tgz');
    execFileSync('tar', ['-czf', path.basename(tarball), '-C', staged, 'package'], {
      cwd: path.dirname(tarball),
    });
    const root = checkout();
    expect(useKit(tarball, root).version).toBe('3.0.0');
    expect(dist(root, 'node_modules')).toBe(NEW_BUILD);
  });

  it('refuses a folder without a build, another package and a missing path', () => {
    const empty = temp();
    writeFileSync(path.join(empty, 'package.json'), '{"name":"@seasonal/kit"}');
    expect(() => useKit(empty, checkout())).toThrow(/no kit build/);
    const other = build();
    writeFileSync(path.join(other, 'package.json'), '{"name":"left-pad","version":"1.0.0"}');
    expect(() => useKit(other, checkout())).toThrow(/not @seasonal\/kit/);
    expect(() => useKit(path.join(empty, 'nope'), checkout())).toThrow(/no kit at/);
  });

  it('keeps an installed copy that is itself the source', () => {
    const root = checkout();
    const own = path.join(root, 'node_modules', '@seasonal', 'kit');
    expect(useKit(own, root).version).toBe('1.0.0');
    expect(dist(root, 'node_modules')).toBe(OLD_BUILD);
    expect(dist(root, 'client/node_modules')).toBe(OLD_BUILD);
  });
});

// Writes into `staged` the folder a tarball from `npm pack` holds: one top folder, "package", with
// the kit's package.json and a new build.
function packageFolderFor(kit, staged) {
  const target = path.join(staged, 'package');
  mkdirSync(path.join(target, 'dist'), { recursive: true });
  writeFileSync(path.join(target, 'package.json'), readFileSync(path.join(kit, 'package.json')));
  writeFileSync(path.join(target, 'dist', 'index.js'), NEW_BUILD);
}
