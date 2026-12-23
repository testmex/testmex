#!/usr/bin/env node
/**
 * Lets an agent migrate a copy of the workspace, then scores the result.
 *
 *   node bench.mjs --arm bare|agent|vitestify --name <run name> [--workspace react|angular] [--model sonnet]
 *
 * Both arms get the same goal, model, permissions, and knowledge: the "agent"
 * arm reads the recipes of vitestify from an instructions file. What differs is
 * the deterministic migration, the handoff, and the check.
 */
import { execFileSync, spawn } from 'node:child_process';
import {
  createWriteStream,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { measureTokens } from './measure-tokens.mjs';
import { WORKSPACES } from './workspaces.mjs';

const VITESTIFY = join(import.meta.dirname, '../packages/vitestify');
const RESULTS = join(import.meta.dirname, 'results');
const RECIPES = [
  ['Failures after the migration', 'packs/jest/rolled-back.recipe.md'],
  [
    'Failures after the migration, with Angular',
    'packs/jest/rolled-back-angular.recipe.md',
  ],
  ...[
    'config',
    'render',
    'render-react',
    'render-angular',
    'actions',
    'assertions',
    'mocks',
  ].map((name) => [
    `Browser mode: ${name}`,
    `packs/browser-mode/recipes/browser-mode-${name}.md`,
  ]),
  ['Browser mode: fake timers', 'packs/browser-mode/recipes/fake-timers.md'],
];

const { values } = parseArgs({
  options: {
    arm: { type: 'string' },
    'max-budget-usd': { type: 'string', default: '30' },
    model: { type: 'string', default: 'sonnet' },
    name: { type: 'string' },
    'prepare-only': { type: 'boolean' },
    workspace: { type: 'string', default: 'react' },
  },
});
const workspace = WORKSPACES[values.workspace];

const GOAL = `\
Migrate all the tests of this workspace from Jest to Vitest.

- ${workspace.componentsGoal}
- Each project has its own vitest.config.mts, and its tests pass when running \`npx vitest run --config vitest.config.mts\` from the project.
- Keep the same tests, with the same titles, and do not weaken them. Do not edit the code under test.
- Playwright and Chromium are already installed: do not upgrade playwright, and do not download browsers.
- Do not commit. Work autonomously until everything is done: nobody can answer questions.`;

const ARMS = {
  /* What the agent knows by itself. */
  bare: { prompt: GOAL, prepare: () => undefined },
  agent: {
    prompt: `${GOAL}\n\nFollow the instructions in MIGRATION.md.`,
    prepare: (root) =>
      writeFileSync(join(root, 'MIGRATION.md'), createInstructions()),
  },
  vitestify: {
    prompt: `${GOAL}\n\nStart with \`npx @testmex/vitestify --report --with browser-mode\`, then follow .vitestify/HANDOFF.md.`,
    prepare: (root) => {
      const directory = mkdtempSync(join(tmpdir(), 'vitestify-'));
      run(VITESTIFY, 'npx', 'vite', 'build');
      run(VITESTIFY, 'pnpm', 'pack', '--pack-destination', directory);
      const [tarball] = readdirSync(directory);
      run(root, 'pnpm', 'add', '-D', join(directory, tarball));
    },
  },
};

const arm = ARMS[values.arm];
if (arm === undefined || values.name === undefined || workspace === undefined) {
  throw new Error(
    `Usage: bench.mjs --arm ${Object.keys(ARMS).join('|')} --name <run name> [--workspace ${Object.keys(WORKSPACES).join('|')}]`,
  );
}

/* Out of the repository, so that the agent can't read its instructions nor the sources of vitestify. */
const root = join(mkdtempSync(join(tmpdir(), 'bench-')), 'notary-workspace');
prepareWorkspace(root);
console.log(`Workspace: ${root}`);
if (values['prepare-only']) {
  process.exit(0);
}

mkdirSync(RESULTS, { recursive: true });
const agent = await runAgent({ prompt: arm.prompt, root });
console.log(JSON.stringify(agent, null, 2));
const scorePath = join(root, '../score.json');
run(
  import.meta.dirname,
  'node',
  'score.mjs',
  root,
  '--workspace',
  values.workspace,
  '--json',
  scorePath,
);
writeFileSync(
  join(RESULTS, `${values.name}.json`),
  `${JSON.stringify({ arm: values.arm, workspace: values.workspace, agent, score: JSON.parse(readFileSync(scorePath, 'utf8')) }, null, 2)}\n`,
);

function prepareWorkspace(root) {
  mkdirSync(root);
  const archive = execFileSync(
    'tar',
    ['--exclude=node_modules', '--exclude=README.md', '-cf', '-', '.'],
    { cwd: workspace.path, maxBuffer: 1e8 },
  );
  execFileSync('tar', ['-xf', '-'], { cwd: root, input: archive });
  run(root, 'pnpm', 'install', '--frozen-lockfile');
  arm.prepare(root);
  run(root, 'git', 'init', '-q');
  run(root, 'git', 'add', '-A');
  run(
    root,
    'git',
    '-c',
    'user.name=bench',
    '-c',
    'user.email=bench@example.com',
    'commit',
    '-qm',
    'init',
  );
}

function createInstructions() {
  const instructions = readFileSync(
    join(import.meta.dirname, 'instructions.md'),
    'utf8',
  );
  const recipes = RECIPES.map(([title, path]) => {
    const recipe = readFileSync(join(VITESTIFY, 'src', path), 'utf8');
    /* All recipes are in the same file, so links would be broken. */
    return `## ${title}\n${recipe.replace(/^# .*\n/, '').replace(/\[([^\]]+)\]\(\.\/[^)]+\)/g, '$1')}`;
  });
  /* This is about files that vitestify rolled back. */
  recipes[0] = recipes[0].replace(
    /\nThese tests fail[\s\S]*?(?=Symptoms)/,
    '\n',
  );
  return [instructions, ...recipes].join('\n');
}

/** Settings, skills, and MCP servers of the user are left out to make runs comparable. */
async function runAgent({ prompt, root }) {
  const args = [
    '-p',
    prompt,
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
  ];
  const startTime = Date.now();
  const child = spawn('claude', args, {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const transcriptPath = join(root, '../transcript.jsonl');
  child.stdout.pipe(createWriteStream(transcriptPath));
  await new Promise((resolve) => child.on('close', resolve));
  const minutes = Math.round((Date.now() - startTime) / 6_000) / 10;

  const events = readFileSync(transcriptPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  /* There can be many results when subagents wake the agent up: they are cumulative, except turns. Their durations leave out the time spent waiting for subagents. */
  const results = events.filter(({ type }) => type === 'result');
  const result = results.at(-1);
  const toolCalls = {};
  for (const { message, type } of events) {
    for (const block of type === 'assistant' ? message.content : []) {
      if (block.type === 'tool_use') {
        toolCalls[block.name] = (toolCalls[block.name] ?? 0) + 1;
      }
    }
  }
  return {
    outcome: result.subtype,
    minutes,
    costUsd: Math.round(result.total_cost_usd * 100) / 100,
    turns: results.reduce((total, { num_turns }) => total + num_turns, 0),
    toolCalls,
    tokens: measureTokens(events),
    permissionDenials: result.permission_denials?.length ?? 0,
    summary: result.result,
  };
}

function run(cwd, command, ...args) {
  execFileSync(command, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
}
