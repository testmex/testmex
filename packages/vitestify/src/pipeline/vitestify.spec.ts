import { describe, expect, it } from 'vitest';
import { relativePath } from '../core/models/relative-path';
import { CommandRunnerFake } from '../core/ports/command-runner.fake';
import { FileSystemFake } from '../core/ports/file-system.fake';
import { VitestJsonReport } from '../packs/jest/transforms/jest-test/jest-test.transform';
import { nxWorkspaceMother } from '../packs/nx/nx-workspace-infra.mother';
import { Vitestify } from './vitestify';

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
          '--outputFile.json=../../.vitestify/test-reports/libs__recipe.json',
        ],
        migrated: ['libs/recipe/src/a.spec.ts'],
        rolledBack: [
          {
            path: 'libs/recipe/src/b.jest.cts',
            target: 'libs/recipe/src/b.spec.ts',
            attempt: '.vitestify/attempts/libs/recipe/src/b.spec.ts.attempt',
            recipe: '.vitestify/recipes/rolled-back.md',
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
    expect
      .soft(
        await fileSystem.maybeReadFile(relativePath('.vitestify/HANDOFF.md')),
      )
      .toContain(
        '| libs/recipe | 1 | - | .vitestify/projects/libs__recipe.md |',
      );
    expect
      .soft(
        await fileSystem.maybeReadFile(
          relativePath('.vitestify/projects/libs__recipe.md'),
        ),
      )
      .toContain('✗ b\nError: 💥');
  });

  it('records the baseline once, before the migration', async () => {
    const { fileSystem, vitestify } = await setUpWithFailingTest();
    const baselinePath = relativePath('.vitestify/baseline.json');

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
        message: 'not migrated yet',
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
}: { installError?: Error } = {}) {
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
      command: [
        'npx',
        'jest',
        '--ci',
        '--json',
        '--coverage=false',
        '--config',
        'jest.config.ts',
      ],
      cwd,
      output: createReport({ a: null, b: null }),
    },
    {
      command: [
        'npx',
        'vitest',
        'run',
        '--reporter=json',
        '--config',
        'vitest.config.mts',
      ],
      cwd,
      output: createReport({ a: null, b: 'Error: 💥' }),
    },
  ]);

  return {
    fileSystem,
    vitestify,
    writeVitestReport: (tests: string[]) =>
      fileSystem.writeFile(
        relativePath('.vitestify/test-reports/libs__recipe.json'),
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
          command: [
            'npx',
            'vitest',
            'run',
            '--reporter=json',
            '--config',
            'vitest.config.mts',
          ],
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
