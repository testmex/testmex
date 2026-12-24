#!/usr/bin/env node
/**
 * Asks an agent if anything is left to migrate, in a copy of the workspace.
 *
 *   node ask-agent.mjs --workspace <created workspace> --name <run name> [--model sonnet]
 */
import { execFileSync, spawn } from 'node:child_process';
import {
  createWriteStream,
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createInstructions } from '../create-instructions.mjs';
import { measureTokens } from '../measure-tokens.mjs';

const PROMPT = `\
This workspace was migrated from Jest, jsdom, and Testing Library to Vitest, with component tests in browser mode. All its tests pass.

According to the instructions in MIGRATION.md, does anything still need to be migrated?

- Check the whole workspace: tests, their helpers, configs, and dependencies.
- Do not change anything: only report.
- Exceptions with a \`vitestify-ignore\` comment were reviewed: do not report them.
- Write your findings to findings.json, as an array of { "path": string, "line": number | null, "reason": string }, with one entry per place to migrate. Write [] if nothing is left.
- Work autonomously: nobody can answer questions.`;

const { values } = parseArgs({
  options: {
    'max-budget-usd': { type: 'string', default: '5' },
    model: { type: 'string', default: 'sonnet' },
    name: { type: 'string' },
    workspace: { type: 'string' },
  },
});

const directory = mkdtempSync(join(tmpdir(), 'audit-'));
const root = join(directory, 'notary-workspace');
execFileSync('cp', ['-a', values.workspace, root]);
writeFileSync(join(root, 'MIGRATION.md'), createInstructions());
console.log(`Workspace: ${root}`);

const startTime = Date.now();
const child = spawn(
  'claude',
  [
    '-p',
    PROMPT,
    '--model',
    values.model,
    '--max-budget-usd',
    values['max-budget-usd'],
    '--permission-mode',
    'auto',
    '--setting-sources',
    'project',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--output-format',
    'stream-json',
    '--verbose',
  ],
  { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] },
);
const transcriptPath = join(directory, 'transcript.jsonl');
child.stdout.pipe(createWriteStream(transcriptPath));
await new Promise((resolve) => child.on('close', resolve));

const events = readFileSync(transcriptPath, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const result = events.filter(({ type }) => type === 'result').at(-1);
const findingsPath = join(root, 'findings.json');
const run = {
  name: values.name,
  outcome: result.subtype,
  minutes: Math.round((Date.now() - startTime) / 6_000) / 10,
  costUsd: Math.round(result.total_cost_usd * 100) / 100,
  turns: result.num_turns,
  tokens: measureTokens(events),
  changedFiles: execFileSync('git', ['status', '--short'], { cwd: root })
    .toString()
    .split('\n')
    .filter((line) => line && !/MIGRATION\.md|findings\.json/.test(line)),
  findings: existsSync(findingsPath)
    ? JSON.parse(readFileSync(findingsPath, 'utf8'))
    : null,
  summary: result.result,
};
writeFileSync(join(directory, 'run.json'), `${JSON.stringify(run, null, 2)}\n`);
console.log(
  JSON.stringify({ ...run, findings: run.findings?.length }, null, 2),
);
