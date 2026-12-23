#!/usr/bin/env node
/**
 * Lets an agent migrate a copy of the workspace, then scores the result.
 *
 *   node bench.mjs --arm agent|vitestify --name <run name> [--model sonnet]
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

const WORKSPACE = join(import.meta.dirname, 'notary-workspace');
const VITESTIFY = join(import.meta.dirname, '../packages/vitestify');
const RESULTS = join(import.meta.dirname, 'results');
const RECIPES = [
  ['Failures after the migration', 'packs/jest/rolled-back.recipe.md'],
  ...['config', 'render', 'actions', 'assertions', 'mocks'].map((name) => [
    `Browser mode: ${name}`,
    `packs/browser-mode/recipes/browser-mode-${name}.md`,
  ]),
];

const GOAL = `\
Migrate all the tests of this workspace from Jest to Vitest.

- Tests of React components and hooks (all the projects in libs/frontend) must run in Vitest browser mode (Chromium with Playwright, headless), using vitest-browser-react, locators, browser actions, and assertions that retry. Nothing should be left from Testing Library nor from jsdom.
- Each project has its own vitest.config.mts, and its tests pass when running \`npx vitest run --config vitest.config.mts\` from the project.
- Keep the same tests, with the same titles, and do not weaken them. Do not edit the code under test.
- Playwright and Chromium are already installed: do not upgrade playwright, and do not download browsers.
- Do not commit. Work autonomously until everything is done: nobody can answer questions.`;

const ARMS = {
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

const { values } = parseArgs({
  options: {
    arm: { type: 'string' },
    'max-budget-usd': { type: 'string', default: '30' },
    model: { type: 'string', default: 'sonnet' },
    name: { type: 'string' },
    'prepare-only': { type: 'boolean' },
  },
});
const arm = ARMS[values.arm];
if (arm === undefined || values.name === undefined) {
  throw new Error(
    `Usage: bench.mjs --arm ${Object.keys(ARMS).join('|')} --name <run name>`,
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
run(import.meta.dirname, 'node', 'score.mjs', root, '--json', scorePath);
writeFileSync(
  join(RESULTS, `${values.name}.json`),
  `${JSON.stringify({ arm: values.arm, agent, score: JSON.parse(readFileSync(scorePath, 'utf8')) }, null, 2)}\n`,
);

function prepareWorkspace(root) {
  mkdirSync(root);
  const archive = execFileSync(
    'tar',
    ['--exclude=node_modules', '--exclude=README.md', '-cf', '-', '.'],
    { cwd: WORKSPACE, maxBuffer: 1e8 },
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
    return `## ${title}\n${recipe.replace(/^# .*\n/, '')}`;
  });
  /* This is about files that vitestify rolled back. */
  recipes[0] = recipes[0].replace(
    /\nThese tests fail[\s\S]*?(?=When all files)/,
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
  const child = spawn('claude', args, {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const transcriptPath = join(root, '../transcript.jsonl');
  child.stdout.pipe(createWriteStream(transcriptPath));
  await new Promise((resolve) => child.on('close', resolve));

  const events = readFileSync(transcriptPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  /* There can be many results when background work wakes the agent up: they are cumulative, except durations. */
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
  const sum = (key) =>
    Object.values(result.modelUsage).reduce(
      (total, usage) => total + usage[key],
      0,
    );

  return {
    outcome: result.subtype,
    minutes:
      Math.round(
        results.reduce((total, { duration_ms }) => total + duration_ms, 0) /
          6_000,
      ) / 10,
    costUsd: Math.round(result.total_cost_usd * 100) / 100,
    turns: results.reduce((total, { num_turns }) => total + num_turns, 0),
    toolCalls,
    tokens: {
      output: sum('outputTokens'),
      input: sum('inputTokens') + sum('cacheCreationInputTokens'),
      cacheRead: sum('cacheReadInputTokens'),
    },
    models: Object.keys(result.modelUsage),
    permissionDenials: result.permission_denials?.length ?? 0,
    summary: result.result,
  };
}

function run(cwd, command, ...args) {
  execFileSync(command, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
}
