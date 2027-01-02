// ============================================================
// File:        mergeTakes.mjs
// Path:        scripts/pictures/mergeTakes.mjs
// Project:     Seasonal Entertainment
// Description: The shards of one side of the picture run (one job per window and text size) each
//              leave take folders (`<shard>/<window>/take.json` and the pictures, shoot.mjs); the
//              compare job needs one take for the side. `node scripts/pictures/mergeTakes.mjs
//              <in> <side> <out>` puts every take under `<in>/pictures-<side>-*` into the one
//              folder <out> (the kit's take format: `take.json` and the PNGs). A picture in two
//              takes is an error: the names carry the window, the text size, the state and the
//              page, so it cannot happen unless a shard ran twice.
// ============================================================

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

// Every folder below `root` that holds a take.json.
function takesIn(root) {
  const found = [];
  const walk = (dir) => {
    if (existsSync(path.join(dir, 'take.json'))) found.push(dir);
    else
      for (const entry of readdirSync(dir, { withFileTypes: true }))
        if (entry.isDirectory()) walk(path.join(dir, entry.name));
  };
  walk(root);
  return found;
}

// Merges the takes under the given shard folders into `out`; returns the number of pictures.
export function mergeTakes(shards, out) {
  mkdirSync(out, { recursive: true });
  const entries = [];
  const seen = new Set();
  for (const shard of shards) {
    for (const take of takesIn(shard)) {
      for (const entry of JSON.parse(readFileSync(path.join(take, 'take.json'), 'utf8'))) {
        if (seen.has(entry.file)) throw new Error(`the picture ${entry.file} is in two takes`);
        seen.add(entry.file);
        if (!entry.notComparable)
          copyFileSync(path.join(take, entry.file), path.join(out, entry.file));
        entries.push(entry);
      }
    }
  }
  writeFileSync(path.join(out, 'take.json'), JSON.stringify(entries, null, 2));
  return entries.length;
}

if (import.meta.main) {
  const [input, side, out] = process.argv.slice(2);
  if (!input || !side || !out) {
    console.error('usage: node scripts/pictures/mergeTakes.mjs <in> <side> <out>');
    process.exit(2);
  }
  const shards = readdirSync(input)
    .filter((name) => name.startsWith(`pictures-${side}-`))
    .map((name) => path.join(input, name));
  const count = mergeTakes(shards, out);
  console.log(`[merge] ${side}: ${shards.length} shards, ${count} pictures`);
  process.exit(shards.length === 0 || count === 0 ? 1 : 0);
}
