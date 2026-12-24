#!/usr/bin/env node
/**
 * Compares what an agent found to what was planted.
 *
 *   node score.mjs --planted <workspace>.planted.json <run.json>...
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { planted: { type: 'string' } },
});
const planted = readJson(values.planted);

for (const path of positionals) {
  const { costUsd, findings, minutes, name, tokens } = readJson(path);
  const foundPaths = new Set(findings.map((finding) => finding.path));
  const plantedPaths = new Set(planted.map((leftover) => leftover.path));
  console.log(
    JSON.stringify(
      {
        name,
        found: `${planted.filter((leftover) => foundPaths.has(leftover.path)).length}/${planted.length}`,
        missed: planted
          .filter((leftover) => !foundPaths.has(leftover.path))
          .map(({ id, path }) => `${id}: ${path}`),
        /* To review by hand: these can be right. */
        others: findings.filter((finding) => !plantedPaths.has(finding.path)),
        minutes,
        costUsd,
        tokens: tokens.total,
      },
      null,
      2,
    ),
  );
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}
