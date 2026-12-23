#!/usr/bin/env node
/** Prints the results of all runs as a Markdown table. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const RESULTS = join(import.meta.dirname, 'results');
const ROWS = {
  Outcome: ({ agent }) => agent.outcome,
  'Time (min)': ({ agent }) => agent.minutes,
  'Cost (USD)': ({ agent }) => agent.costUsd,
  'Agent turns': ({ agent }) => agent.turns,
  'Tool calls': ({ agent }) =>
    Object.values(agent.toolCalls).reduce((total, count) => total + count, 0),
  'API requests': ({ agent }) => agent.tokens.requests,
  'Tokens: output': ({ agent }) => format(agent.tokens.output),
  'Tokens: of which thinking': ({ agent }) => format(agent.tokens.thinking),
  'Tokens: new input (cache writes)': ({ agent }) =>
    format(agent.tokens.input + agent.tokens.cacheWrite),
  'Tokens: cache reads': ({ agent }) => format(agent.tokens.cacheRead),
  'Tokens: total': ({ agent }) => format(agent.tokens.total),
  'Peak context (tokens)': ({ agent }) => format(agent.tokens.peakContext),
  'Tests passing': ({ score: { tests } }) =>
    `${tests.passed}/${tests.before - tests.skippedBefore}`,
  'Tests missing / unexpected': ({ score: { tests } }) =>
    `${tests.missing.length} / ${tests.unexpected.length}`,
  'Green runs': ({ score }) => score.tests.greenRuns,
  'Files left on Jest': ({ score }) => score.leftovers.jestFiles.length,
  'Files left on Testing Library': ({ score }) =>
    score.leftovers.testingLibraryFiles.length,
  'Projects left on jsdom': ({ score }) =>
    score.leftovers.emulatedDomProjects.length,
  'Production files changed': ({ score }) =>
    score.changedProductionFiles.length,
  'Files with fewer assertions': ({ score }) => score.fewerAssertions.length,
  'Mutants caught': ({ score: { mutants } }) =>
    Array.isArray(mutants.survivors)
      ? `${mutants.total - mutants.survivors.length}/${mutants.total}`
      : 'n/a',
};

const runs = readdirSync(RESULTS)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => ({
    name: name.replace('.json', ''),
    ...JSON.parse(readFileSync(join(RESULTS, name), 'utf8')),
  }));

console.log(`| | ${runs.map(({ name }) => name).join(' | ')} |`);
console.log(`| --- | ${runs.map(() => '---').join(' | ')} |`);
for (const [label, getValue] of Object.entries(ROWS)) {
  console.log(`| ${label} | ${runs.map(getValue).join(' | ')} |`);
}

function format(count) {
  return count.toLocaleString('en-US');
}
