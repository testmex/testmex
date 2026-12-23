import { describe, expect, it } from 'vitest';
import { relativePath } from '../core/models/relative-path';
import { CommandRunnerFake } from '../core/ports/command-runner.fake';
import { FileSystemFake } from '../core/ports/file-system.fake';
import {
  HANG_GUARD_REPORTER_PATH,
  type VitestJsonReport,
} from '../packs/jest/transforms/jest-test/jest-test.transform';
import { nxWorkspaceMother } from '../packs/nx/nx-workspace-infra.mother';
import { Vitestify } from './vitestify';

const JEST_COMMAND = [
  'npx',
  'jest',
  '--ci',
  '--json',
  '--coverage=false',
  '--config',
  'jest.config.ts',
];
const VITEST_COMMAND = [
  'npx',
  'vitest',
  'run',
  '--reporter=json',
  `--reporter=${HANG_GUARD_REPORTER_PATH}`,
  '--config',
  'vitest.config.mts',
];

describe(Vitestify, () => {
  it('applies transforms and commits', async () => {
    const { configureWorkspace, fileSystem, vitestify } = setUp();

    configureWorkspace(
      nxWorkspaceMother
        .withApp('my-app')
        .withAppFile('my-app', 'jest.config.ts', 'export default {}')
        .withAppFile('my-app', 'src/app.spec.ts', "jest.mock('./foo');"),
    );

    await vitestify.run();

    expect(
      await fileSystem.maybeReadFile(
        relativePath('apps/my-app/src/app.spec.ts'),
      ),
    ).toContain("vi.mock('./foo');");
  });

  it('reports what is left to an agent', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest();

    const { projects } = await vitestify.report();

    expect.soft(projects).toMatchObject([
      {
        path: 'libs/recipe',
        testCommand: [
          'npx',
          'vitest',
          'run',
          '--config',
          'vitest.config.mts',
          '--reporter=default',
          '--reporter=json',
          '--outputFile.json=../../.vitestify/data/test-reports/libs__recipe.json',
        ],
        migrated: ['libs/recipe/src/a.spec.ts'],
        rolledBack: [
          {
            path: 'libs/recipe/src/b.jest.cts',
            attempt: '.vitestify/attempts/libs/recipe/src/b.spec.ts.attempt',
            failures: [{ test: 'b', message: 'Error: 💥' }],
          },
        ],
        tasks: [],
      },
    ]);
    expect
      .soft(
        await fileSystem.maybeReadFile(relativePath('.vitestify/.gitignore')),
      )
      .toBe('*\n');
    expect
      .soft(
        await fileSystem.maybeReadFile(
          relativePath('.vitestify/attempts/libs/recipe/src/b.spec.ts.attempt'),
        ),
      )
      .toContain('vi.fn()');
    expect.soft(
      await fileSystem.maybeReadFile(relativePath('.vitestify/HANDOFF.md')),
    ).toBe(`\
# Vitestify handoff

1 test files are on Vitest. This is all that is left:

- [libs/recipe](projects/libs__recipe.md): 1 files

1. Read the [rules](RULES.md), then follow the file of each project.
2. Run \`npx @testmex/vitestify --check\`, and fix what it reports.
3. Run \`npx @testmex/vitestify --cleanup\` to remove Jest, and review what it lists.
`);
    expect.soft(
      await fileSystem.maybeReadFile(
        relativePath('.vitestify/projects/libs__recipe.md'),
      ),
    ).toBe(`\
# libs/recipe

Follow the [rules](../RULES.md). Paths are relative to the project.

## Rolled back

These files failed on Vitest. Follow the [recipe](../recipes/rolled-back.md), starting from the attempt.

src/b.jest.cts ([attempt](../attempts/libs/recipe/src/b.spec.ts.attempt)):

\`\`\`
✗ b
Error: 💥
\`\`\`

## Verify

\`\`\`sh
(cd libs/recipe && npx vitest run --config vitest.config.mts --reporter=default --reporter=json --outputFile.json=../../.vitestify/data/test-reports/libs__recipe.json)
npx @testmex/vitestify --check --project libs/recipe
\`\`\`
`);
  });

  it('does not repeat an error that many files have', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest({
      vitestReport: JSON.stringify({
        testResults: ['a', 'b'].map((name) => ({
          name: `/workspace/libs/recipe/src/${name}.spec.ts`,
          status: 'failed',
          message: '\u001b[31mError:\u001b[39m 💥',
        })),
      } satisfies VitestJsonReport),
    });

    await vitestify.report();

    expect(
      await fileSystem.maybeReadFile(
        relativePath('.vitestify/projects/libs__recipe.md'),
      ),
    ).toContain(`
- src/a.jest.cts ([attempt](../attempts/libs/recipe/src/a.spec.ts.attempt))
- src/b.jest.cts ([attempt](../attempts/libs/recipe/src/b.spec.ts.attempt))

\`\`\`
Error: 💥
\`\`\`
`);
  });

  it('starts with errors that many projects have', async () => {
    const message = 'Error: 💥';
    const { commandRunner, fileSystem, vitestify } = setUp();
    fileSystem.configure({
      [relativePath('package.json')]: '{}',
      ...Object.fromEntries(
        ['cart', 'recipe'].flatMap((name) => [
          [
            relativePath(`libs/${name}/jest.config.ts`),
            `module.exports = { displayName: '${name}' };`,
          ],
          [relativePath(`libs/${name}/a.spec.ts`), `it('a', () => jest.fn());`],
        ]),
      ),
    });
    commandRunner.configure([
      {
        command: ['npm', 'add', '-D', 'vite-tsconfig-paths', 'vitest'],
        output: '',
      },
      ...['cart', 'recipe'].flatMap((name) => {
        const cwd = relativePath(`libs/${name}`);
        const createReportWith = (status: string) =>
          JSON.stringify({
            testResults: [
              { name: `/workspace/${cwd}/a.spec.ts`, status, message },
            ],
          } satisfies VitestJsonReport);
        return [
          { command: JEST_COMMAND, cwd, output: createReportWith('passed') },
          { command: VITEST_COMMAND, cwd, output: createReportWith('failed') },
        ];
      }),
    ]);

    await vitestify.report();

    expect(
      await fileSystem.maybeReadFile(relativePath('.vitestify/HANDOFF.md')),
    ).toContain(`
2 files of many projects fail with the same error. Fix it first:

\`\`\`
Error: 💥
\`\`\`

1. Read the`);
  });

  it('lists the lines to migrate per file', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest();
    await fileSystem.writeFile(
      relativePath('libs/recipe/src/testing/driver.ts'),
      `\
import { fireEvent, screen } from '@testing-library/dom';
export const save = () => fireEvent.click(screen.getByText('Save'));
`,
    );

    await vitestify.report({ groups: ['browser-mode'] });

    expect(
      await fileSystem.maybeReadFile(
        relativePath('.vitestify/projects/libs__recipe.md'),
      ),
    ).toContain(`\
| File | [browser-mode-render](../recipes/browser-mode-render.md) | [browser-mode-actions](../recipes/browser-mode-actions.md) |
| --- | --- | --- |
| src/testing/driver.ts | 1 | 2 |
`);
  });

  it('writes the recipes with all the files that they link to', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest();

    await vitestify.report({ groups: ['browser-mode'] });

    const recipes = await fileSystem.maybeReadFile(
      relativePath('.vitestify/recipes/browser-mode-render.md'),
    );
    const links = [...(recipes ?? '').matchAll(/\]\(\.\/([^)#]+)\)/g)];
    expect.soft(links.length).toBeGreaterThan(0);
    for (const [, fileName] of links) {
      expect
        .soft(
          await fileSystem.maybeReadFile(
            relativePath(`.vitestify/recipes/${fileName}`),
          ),
          fileName,
        )
        .not.toBeNull();
    }
  });

  it('records the baseline once, before the migration', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest();
    const baselinePath = relativePath('.vitestify/data/baseline.json');

    await vitestify.report();
    const baseline = await fileSystem.maybeReadFile(baselinePath);
    await vitestify.report();

    expect.soft(JSON.parse(baseline ?? '')).toMatchObject({
      files: [
        {
          id: 'libs/recipe/src/a',
          tests: [{ name: 'a', status: 'passed' }],
          staticTests: [{ name: 'a', assertionCount: 1 }],
        },
        {
          id: 'libs/recipe/src/b',
          tests: [{ name: 'b', status: 'passed' }],
          staticTests: [{ name: 'b', assertionCount: 1 }],
        },
      ],
    });
    expect.soft(await fileSystem.maybeReadFile(baselinePath)).toBe(baseline);
  });

  it('checks that the agent is done', async () => {
    const { fileSystem, vitestify, writeVitestReport } =
      await setUpWithFailingTest();
    await vitestify.report();

    await writeVitestReport(['a']);
    expect.soft((await vitestify.check()).issues).toEqual([
      {
        type: 'still-on-jest',
        path: 'libs/recipe/src/b.jest.cts',
        message: '',
      },
    ]);

    await fileSystem.deleteFile(relativePath('libs/recipe/src/b.jest.cts'));
    await fileSystem.writeFile(
      relativePath('libs/recipe/src/b.spec.ts'),
      `import { expect, it } from 'vitest'; it('b', () => { expect(1).toBe(1); });`,
    );
    await writeVitestReport(['a', 'b']);
    expect.soft(await vitestify.check()).toEqual({
      issues: [],
      warnings: [],
      testCount: { before: 2, after: 2 },
    });
  });

  it('does not clean up when the migration is not done', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest();
    await vitestify.report();

    await expect
      .soft(vitestify.cleanup())
      .rejects.toThrow('The migration is not done');
    expect
      .soft(
        await fileSystem.maybeReadFile(
          relativePath('libs/recipe/jest.config.ts'),
        ),
      )
      .not.toBeNull();
  });

  it('can not check without a report', async () => {
    const { vitestify } = setUp();

    await expect(vitestify.check()).rejects.toThrow('--report` first');
  });

  it('stops before migrating tests when Vitest can not be installed', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest({
      installError: new Error('ERESOLVE'),
    });

    await expect.soft(vitestify.report()).rejects.toThrow('ERESOLVE');
    expect
      .soft(
        await fileSystem.maybeReadFile(
          relativePath('libs/recipe/src/a.jest.cts'),
        ),
      )
      .not.toContain('vitest');
  });
});

/** `a` can be migrated but `b` fails on Vitest. */
async function setUpWithFailingTest({
  installError,
  vitestReport = createReport({ a: null, b: 'Error: 💥' }),
}: { installError?: Error; vitestReport?: string } = {}) {
  const { commandRunner, fileSystem, vitestify } = setUp();
  const cwd = relativePath('libs/recipe');
  const install = [
    'npm',
    'add',
    '-D',
    'vite-tsconfig-paths',
    'vitest',
  ] as const;

  fileSystem.configure({
    [relativePath('package.json')]: '{}',
    [relativePath('libs/recipe/jest.config.ts')]:
      `module.exports = { displayName: 'recipe' };`,
    [relativePath('libs/recipe/src/a.spec.ts')]:
      `it('a', () => { expect(jest.fn()).not.toHaveBeenCalled(); });`,
    [relativePath('libs/recipe/src/b.spec.ts')]:
      `it('b', () => { expect(jest.fn()).not.toHaveBeenCalled(); });`,
  });
  commandRunner.configure([
    installError
      ? { command: install, error: installError }
      : { command: install, output: '' },
    {
      command: JEST_COMMAND,
      cwd,
      output: createReport({ a: null, b: null }),
    },
    {
      command: VITEST_COMMAND,
      cwd,
      output: vitestReport,
    },
  ]);

  return {
    fileSystem,
    vitestify,
    writeVitestReport: (tests: string[]) =>
      fileSystem.writeFile(
        relativePath('.vitestify/data/test-reports/libs__recipe.json'),
        createReport(Object.fromEntries(tests.map((test) => [test, null]))),
      ),
  };
}

function createReport(errors: Record<string, string | null>): string {
  return JSON.stringify({
    startTime: 0,
    testResults: Object.entries(errors).map(([test, error]) => ({
      name: `/workspace/libs/recipe/src/${test}.spec.ts`,
      status: error === null ? 'passed' : 'failed',
      assertionResults: [
        {
          fullName: test,
          status: error === null ? 'passed' : 'failed',
          failureMessages: error === null ? [] : [error],
        },
      ],
    })),
  } satisfies VitestJsonReport);
}

function setUp() {
  const commandRunner = new CommandRunnerFake();
  const fileSystem = new FileSystemFake();

  return {
    commandRunner,
    configureWorkspace: (mother: typeof nxWorkspaceMother) => {
      commandRunner.configure([
        ...mother.buildCommands(),
        // TODO: this needs an object mother
        {
          command: VITEST_COMMAND,
          cwd: relativePath('apps/my-app'),
          output: JSON.stringify({
            testResults: [],
          } satisfies VitestJsonReport),
        },
      ]);
      fileSystem.configure(mother.buildFiles());
    },
    fileSystem,
    vitestify: new Vitestify({
      commandRunner,
      fileSystem,
      /* Avoid polluting the terminal. */
      progressReporter: null,
      log: () => undefined,
    }),
  };
}
