#!/usr/bin/env node
/**
 * Scores a migrated copy of the workspace, without relying on vitestify: its
 * `--check` is part of what is being evaluated.
 *
 *   node score.mjs <migrated workspace> [--workspace react|angular] [--json <file>]
 *   node score.mjs --validate [--workspace react|angular]    checks that Jest catches all the mutants
 */
import { execFile, execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { WORKSPACES } from './workspaces.mjs';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    json: { type: 'string' },
    validate: { type: 'boolean' },
    workspace: { type: 'string', default: 'react' },
  },
});

const {
  mutants: MUTANTS,
  path: ORIGINAL,
  zones: ZONES = {},
} = WORKSPACES[values.workspace];
const PROJECTS = git(ORIGINAL, 'ls-files', '-co', '--exclude-standard', '.')
  .filter((path) => /.\/jest\.config\.ts$/.test(path))
  .map((path) => dirname(path));
const COMPONENT_PROJECTS = PROJECTS.filter((path) =>
  path.startsWith('libs/frontend/'),
);
const TEST_FILE = /\.(?:spec|test|jest)\.[cm]?tsx?$/;
/* Files that tests own: a migration may change them, unlike everything else. */
const TEST_SUPPORT =
  /\.(?:spec|test|jest)\.|\/testing\/|\/__mocks__\/|__snapshots__|setup|\/(?:jest|vite|vitest|tsconfig)[^/]*$/;
const STABILITY_RUNS = 3;
const WORKERS = 3;

if (values.validate) {
  const survivors = await findSurvivors({ root: ORIGINAL, run: runJest });
  console.log(
    `${MUTANTS.length - survivors.length}/${MUTANTS.length} mutants are caught by Jest`,
  );
  survivors.forEach((survivor) => console.log(`  survived: ${survivor}`));
  process.exit(survivors.length > 0 ? 1 : 0);
}

const score = await scoreWorkspace(positionals[0]);
if (values.json) {
  writeFileSync(values.json, `${JSON.stringify(score, null, 2)}\n`);
}
console.log(JSON.stringify(score, null, 2));

async function scoreWorkspace(root) {
  const before = await runAll(ORIGINAL, runJest);
  const runs = [];
  for (let i = 0; i < STABILITY_RUNS; i++) {
    runs.push(await runAll(root, runVitest));
  }
  const after = runs[0];
  const isGreen = (run) =>
    run.errors.length === 0 &&
    run.tests.every(({ status }) => status !== 'failed');

  const missing = subtract(before.tests, after.tests);
  const unexpected = subtract(after.tests, before.tests);
  const count = (tests, status) =>
    tests.filter((test) => test.status === status).length;
  const testFiles = git(
    root,
    'ls-files',
    '-co',
    '--exclude-standard',
    '.',
  ).filter(
    (path) => existsSync(join(root, path)) && /^(?:apps|libs)\//.test(path),
  );

  return {
    tests: {
      before: before.tests.length,
      after: after.tests.length,
      passed: count(after.tests, 'passed'),
      failed: count(after.tests, 'failed'),
      skippedBefore:
        before.tests.length -
        count(before.tests, 'passed') -
        count(before.tests, 'failed'),
      skippedAfter:
        after.tests.length -
        count(after.tests, 'passed') -
        count(after.tests, 'failed'),
      missing,
      unexpected,
      errors: after.errors,
      greenRuns: `${runs.filter(isGreen).length}/${STABILITY_RUNS}`,
    },
    leftovers: {
      jestFiles: grep(
        root,
        testFiles,
        /\bjest\.(?!config|setup|preset)\w+\(|\.jest\./,
        { matchPath: true },
      ),
      testBedFiles: grep(root, testFiles, /\bTestBed\s*\.createComponent\(/),
      testingLibraryFiles: grep(
        root,
        testFiles,
        /from ['"]@testing-library\/|\bfireEvent\b|(?<!vi\.)\bwaitFor\(/,
      ),
      emulatedDomProjects: COMPONENT_PROJECTS.filter((project) => {
        const path = findVitestConfig(root, project);
        const config = path ? readWithLocalImports(path) : '';
        return !/browser\s*:/.test(config) || /jsdom|happy-dom/.test(config);
      }),
    },
    fewerAssertions: findFewerAssertions(root, testFiles),
    changedProductionFiles: git(
      root,
      'diff',
      '--name-only',
      firstCommit(root),
      '--',
      'apps',
      'libs',
    ).filter((path) => !TEST_SUPPORT.test(path)),
    changedZones: await findChangedZones(root),
    mutants: {
      total: MUTANTS.length,
      survivors: isGreen(after)
        ? await findSurvivors({ root, run: runVitest })
        : 'not measured: tests are failing',
    },
  };
}

/**
 * Tests can all pass with another change detection than the one of the
 * application: ask the projects which one they run with.
 */
async function findChangedZones(root) {
  const changes = [];
  for (const [project, usesZone] of Object.entries(ZONES)) {
    const path = join(root, project, 'src/zone-probe.spec.ts');
    const title = usesZone ? 'uses a zone' : 'is zoneless';
    writeFileSync(
      path,
      `\
import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';

it('${title}', () => {
  let isInZone = false;
  TestBed.inject(NgZone).run(() => (isInZone = NgZone.isInAngularZone()));
  expect(isInZone).toBe(${usesZone});
});
`,
    );
    try {
      const { errors, tests } = await runVitest(root, project);
      const probe = tests.find(({ name }) => name.trim() === title);
      if (probe?.status !== 'passed') {
        changes.push(
          `${project}: expected that it ${title}${probe ? '' : ` (${errors.join() || 'not run'})`}`,
        );
      }
    } finally {
      rmSync(path, { force: true });
    }
  }
  return changes;
}

/** Multiset difference of tests, ignoring how runners format parameters. */
function subtract(tests, others) {
  const remaining = others.map(toKey);
  return tests
    .filter((test) => {
      const index = remaining.indexOf(toKey(test));
      if (index !== -1) {
        remaining.splice(index, 1);
      }
      return index === -1;
    })
    .map(({ file, name }) => `${file} > ${name}`);
}

function toKey({ file, name }) {
  return `${file} ${name.replace(/["'`\s{}[\]]/g, '')}`;
}

/** Coarse on purpose: this is a hint of where to look at, mutants are the judge. */
function findFewerAssertions(root, testFiles) {
  const countAssertions = (path) =>
    readFileSync(path, 'utf8').match(
      /\bexpect(?:\s*\.(?:element|poll|soft))?\(/g,
    )?.length ?? 0;

  return git(ORIGINAL, 'ls-files', '-co', '--exclude-standard', 'apps', 'libs')
    .filter((path) => TEST_FILE.test(path))
    .flatMap((path) => {
      const migratedPath = testFiles.find(
        (other) => TEST_FILE.test(other) && toFileId(other) === toFileId(path),
      );
      const before = countAssertions(join(ORIGINAL, path));
      const after = migratedPath
        ? countAssertions(join(root, migratedPath))
        : 0;
      return after < before ? [`${path}: ${before} → ${after}`] : [];
    });
}

async function findSurvivors({ root, run }) {
  const mutants = MUTANTS.map(([file, code, broken]) => ({
    file,
    code,
    broken,
  }));
  const survivors = [];

  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      const copy = join(mkdtempSync(join(tmpdir(), 'mutants-')), 'workspace');
      cpSync(root, copy, { recursive: true, verbatimSymlinks: true });
      try {
        for (let mutant = mutants.shift(); mutant; mutant = mutants.shift()) {
          const path = join(copy, mutant.file);
          const original = readFileSync(path, 'utf8');
          if (original.split(mutant.code).length !== 2) {
            throw new Error(
              `Expected exactly one "${mutant.code}" in ${mutant.file}`,
            );
          }
          writeFileSync(
            path,
            original.replace(mutant.code, () => mutant.broken),
          );
          const project = PROJECTS.find((project) =>
            mutant.file.startsWith(`${project}/`),
          );
          const { errors, tests } = await run(copy, project);
          if (
            errors.length === 0 &&
            tests.every(({ status }) => status !== 'failed')
          ) {
            survivors.push(
              `${mutant.file}: ${mutant.code.trim()} → ${mutant.broken.trim() || '∅'}`,
            );
          }
          writeFileSync(path, original);
        }
      } finally {
        rmSync(dirname(copy), { recursive: true, force: true });
      }
    }),
  );

  return survivors.sort();
}

async function runAll(root, run) {
  const queue = [...PROJECTS];
  const results = [];
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      for (let project = queue.shift(); project; project = queue.shift()) {
        results.push(await run(root, project));
      }
    }),
  );
  return {
    errors: results.flatMap(({ errors }) => errors),
    tests: results.flatMap(({ tests }) => tests),
  };
}

function runJest(root, project) {
  return runTests({
    root,
    project,
    args: ['jest', '--ci', '--json', '--config', 'jest.config.ts'],
    option: '--outputFile',
  });
}

async function runVitest(root, project) {
  const config = findVitestConfig(root, project);
  if (config === undefined) {
    return { errors: [`${project}: no Vitest config`], tests: [] };
  }
  return runTests({
    root,
    project,
    args: ['vitest', 'run', '--reporter=json', '--config', basename(config)],
    option: '--outputFile.json',
  });
}

function findVitestConfig(root, project) {
  return ['mts', 'ts', 'mjs', 'js']
    .map((extension) => join(root, project, `vitest.config.${extension}`))
    .find((path) => existsSync(path));
}

async function runTests({ args, option, project, root }) {
  const directory = mkdtempSync(join(tmpdir(), 'report-'));
  const reportPath = join(directory, 'report.json');
  try {
    let output = '';
    let hasFailed = false;
    try {
      await promisify(execFile)('npx', [...args, `${option}=${reportPath}`], {
        cwd: join(root, project),
        maxBuffer: 1e8,
        timeout: 120_000,
      });
    } catch (error) {
      hasFailed = true;
      output = `${error.stderr ?? ''}`.slice(0, 500) || error.message;
    }
    if (!existsSync(reportPath)) {
      return { errors: [`${project}: ${output}`], tests: [] };
    }
    const { testResults } = JSON.parse(readFileSync(reportPath, 'utf8'));
    const tests = testResults.flatMap(({ assertionResults, name }) =>
      assertionResults.map(({ fullName, status }) => ({
        file: toFileId(relative(root, name)),
        name: fullName,
        status,
      })),
    );
    const errors = testResults
      .filter(
        ({ assertionResults, status }) =>
          status === 'failed' && assertionResults.length === 0,
      )
      .map(
        ({ message, name }) =>
          `${relative(root, name)}: ${message.slice(0, 300)}`,
      );
    /* Unhandled errors only show in the exit code: the report says that everything passes. */
    const isUnexplained =
      hasFailed &&
      errors.length === 0 &&
      tests.every(({ status }) => status !== 'failed');
    return {
      errors: isUnexplained
        ? [`${project}: all tests pass but there are unhandled errors`]
        : errors,
      tests,
    };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function grep(root, paths, pattern, { matchPath = false } = {}) {
  return paths.filter(
    (path) =>
      /\.[cm]?[jt]sx?$/.test(path) &&
      !/jest\.(?:config|setup)/.test(path) &&
      ((matchPath && pattern.test(path)) ||
        pattern.test(readFileSync(join(root, path), 'utf8'))),
  );
}

function toFileId(path) {
  return path.replace(TEST_FILE, '');
}

function firstCommit(root) {
  return git(root, 'rev-list', '--max-parents=0', 'HEAD')[0];
}

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
}

/** Projects can share their config: `import { preset } from '../preset.mts'`. */
function readWithLocalImports(path, seen = new Set()) {
  if (seen.has(path) || !existsSync(path)) {
    return '';
  }
  seen.add(path);

  const content = readFileSync(path, 'utf8');
  const imports = [...content.matchAll(/from ['"](\.[^'"]+)['"]/g)].map(
    ([, specifier]) => join(dirname(path), specifier),
  );
  return [
    content,
    ...imports.flatMap((importedPath) =>
      ['', '.ts', '.mts', '.js', '.mjs'].map((extension) =>
        existsSync(importedPath + extension) &&
        statSync(importedPath + extension).isFile()
          ? readWithLocalImports(importedPath + extension, seen)
          : '',
      ),
    ),
  ].join('\n');
}
