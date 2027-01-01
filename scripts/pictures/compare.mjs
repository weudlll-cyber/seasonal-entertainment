// ============================================================
// File:        compare.mjs
// Path:        scripts/pictures/compare.mjs
// Project:     Seasonal Entertainment
// Description: The compare job of the picture workflow (.github/workflows/pictures.yml):
//              `node scripts/pictures/compare.mjs <in> <out>`. <in> holds the shards' folders,
//              `pictures-base-<shard>` and `pictures-head-<shard>` (a shard is one window at one
//              text size, both colour schemes). Writes to <out> the sheet of every picture that
//              differs (`sheets/<shard>/<window>/<picture>.png`: base, head, difference), the
//              list `differences.txt` and the report `report.md` (also printed): counts, the
//              pictures that differ with the share of changed pixels and the box they lie in,
//              the pictures only one side has. A list for the eye, never a verdict: every
//              picture on it is opened at full size. Exit 1 only when a side has no pictures.
// ============================================================

import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { comparePictures, drawSheet, listPictures } from './pictureDiff.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('usage: node scripts/pictures/compare.mjs <in> <out>');
  process.exit(2);
}

const shards = readdirSync(input)
  .filter((name) => name.startsWith('pictures-base-'))
  .map((name) => name.slice('pictures-base-'.length))
  .sort();
const differing = [];
const onlyBase = [];
const onlyHead = [];
let same = 0;
let missing = 0;

for (const shard of shards) {
  let head;
  let base;
  try {
    head = listPictures(path.join(input, `pictures-head-${shard}`));
    base = listPictures(path.join(input, `pictures-base-${shard}`));
  } catch {
    missing += 1;
    console.log(`[compare] shard ${shard}: a side has no pictures`);
    continue;
  }
  if (base.size === 0 || head.size === 0) missing += 1;
  for (const [name, file] of head) {
    const id = `${shard}/${name}`;
    if (!base.has(name)) onlyHead.push(id);
    else {
      const result = await comparePictures(base.get(name), file);
      if (result.changed === 0) same += 1;
      else {
        const sheet = path.join(output, 'sheets', shard, name);
        mkdirSync(path.dirname(sheet), { recursive: true });
        writeFileSync(sheet, await drawSheet(base.get(name), file, result, id));
        differing.push({ id, ...result, diff: undefined });
      }
    }
  }
  for (const name of base.keys()) if (!head.has(name)) onlyBase.push(`${shard}/${name}`);
}

const percent = (d) => `${((100 * d.changed) / d.total).toFixed(2)} %`;
const where = (d) =>
  d.resized
    ? `size ${d.resized.width}x${d.resized.height} before`
    : `box ${d.box.width}x${d.box.height} at ${d.box.left},${d.box.top}`;
const lines = [
  '## Pictures: base against head',
  '',
  `${shards.length} shards; ${same} pictures the same, ${differing.length} differ, ` +
    `${onlyHead.length} only on the head, ${onlyBase.length} only on the base.`,
  '',
  ...(differing.length
    ? ['### Differ', '', '| Picture | Changed | Where |', '| --- | --- | --- |']
    : []),
  ...differing.map((d) => `| ${d.id} | ${percent(d)} | ${where(d)} |`),
  ...(onlyHead.length ? ['', '### Only on the head', '', ...onlyHead.map((id) => `- ${id}`)] : []),
  ...(onlyBase.length ? ['', '### Only on the base', '', ...onlyBase.map((id) => `- ${id}`)] : []),
];
mkdirSync(output, { recursive: true });
writeFileSync(path.join(output, 'report.md'), `${lines.join('\n')}\n`);
writeFileSync(path.join(output, 'differences.txt'), `${differing.map((d) => d.id).join('\n')}\n`);
console.log(lines.join('\n'));
process.exit(missing || shards.length === 0 ? 1 : 0);
