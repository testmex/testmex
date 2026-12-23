import { describe, expect, it } from 'vitest';
import type { CheckResult } from '../core/models/check-result';
import { relativePath } from '../core/models/relative-path';
import {
  testFileId,
  type BaselineTest,
  type TestStatus,
} from '../core/models/test-baseline';
import {
  createTestingWorkspace,
  WorkspaceFileMother,
  WorkspaceMother,
} from '../core/models/workspace.mother';
import { FileSystemFake } from '../core/ports/file-system.fake';
import { findStaticTests } from '../infra/ast/static-tests';
import type { AgentPlan } from './agent-task-planner';
import { Checker } from './checker';

const TWO_TESTS = `\
it('cooks', () => { expect(a).toBe(1); expect(b).toBe(2); });
it('serves', () => { expect(c).toBe(3); });
`;

describe(Checker, () => {
  it('has no issues when all tests are there', async () => {
    const { check } = setUp();

    expect(await check()).toEqual({
      issues: [],
      warnings: [],
      testCount: { before: 2, after: 2 },
    });
  });

  it('finds missing tests', async () => {
    const { check } = setUp({ after: { cooks: 'passed' } });

    const { issues, testCount } = await check();

    expect.soft(issues).toEqual([
      {
        type: 'missing-test',
        path: 'apps/my-app/src/recipe.spec.ts',
        message: '"serves" is gone',
      },
    ]);
    expect.soft(testCount).toEqual({ before: 2, after: 1 });
  });

  it('finds tests that were not there', async () => {
    const { check } = setUp({
      after: { cooks: 'passed', serves: 'passed', burns: 'passed' },
    });

    expect((await check()).issues).toMatchObject([
      {
        type: 'unexpected-test',
        message: '"burns" was not there before the migration',
      },
    ]);
  });

  it('finds tests that are newly skipped', async () => {
    const { check } = setUp({ after: { cooks: 'passed', serves: 'skipped' } });

    expect((await check()).issues).toMatchObject([
      { type: 'skipped-test', message: '"serves" is skipped' },
    ]);
  });

  it('accepts tests that were already skipped', async () => {
    const { check } = setUp({
      before: { cooks: 'passed', serves: 'skipped' },
      after: { cooks: 'passed', serves: 'skipped' },
    });

    expect((await check()).issues).toEqual([]);
  });

  it('finds failing tests', async () => {
    const { check } = setUp({ after: { cooks: 'failed', serves: 'passed' } });

    expect((await check()).issues).toMatchObject([
      { type: 'failing-test', message: '"cooks" fails' },
    ]);
  });

  it('only warns about tests that were already failing', async () => {
    const { check } = setUp({
      before: { cooks: 'failed', serves: 'passed' },
      after: { cooks: 'failed', serves: 'passed' },
    });

    const { issues, warnings } = await check();

    expect.soft(issues).toEqual([]);
    expect
      .soft(warnings)
      .toMatchObject([
        { type: 'failing-test', message: '"cooks" fails, as on Jest' },
      ]);
  });

  it('finds tests that assert less than before', async () => {
    const { check } = setUp({
      content: TWO_TESTS.replace('expect(b).toBe(2);', ''),
    });

    expect((await check()).issues).toMatchObject([
      {
        type: 'weakened-test',
        message: '"cooks" had 2 assertions, and now has 1',
      },
    ]);
  });

  it('finds files that are still on Jest', async () => {
    const { check } = setUp({ fileName: 'src/recipe.jest.cts' });

    expect((await check()).issues).toEqual([
      {
        type: 'still-on-jest',
        path: 'apps/my-app/src/recipe.jest.cts',
        message: 'not migrated yet',
      },
    ]);
  });

  it('finds files that are gone', async () => {
    const { check } = setUp({ fileName: 'src/other.spec.ts' });

    expect((await check()).issues).toMatchObject([
      {
        type: 'missing-file',
        path: 'apps/my-app/src/recipe.spec.ts',
        message: 'the file is gone with its 2 tests',
      },
    ]);
  });

  it('requires a test report', async () => {
    const { check, fileSystem } = setUp();
    await fileSystem.deleteFile(
      relativePath('.vitestify/test-reports/apps__my-app.json'),
    );

    expect((await check()).issues).toMatchObject([
      { type: 'missing-report', path: 'apps/my-app' },
    ]);
  });

  it('requires a test report that is newer than the tests', async () => {
    const { check, fileSystem } = setUp();
    fileSystem.setModifiedTime(
      relativePath('apps/my-app/src/recipe.spec.ts'),
      2_000,
    );

    expect((await check()).issues).toMatchObject([
      { type: 'stale-report', path: 'apps/my-app' },
    ]);
  });

  it('finds files that Vitest does not run', async () => {
    const { check, writeReport } = setUp();
    await writeReport({ testResults: [] });

    expect((await check()).issues).toMatchObject([
      { type: 'missing-test', message: 'Vitest did not run this file' },
    ]);
  });

  it('finds files that can not be imported', async () => {
    const { check, writeReport } = setUp();
    await writeReport({
      testResults: [
        {
          name: '/workspace/apps/my-app/src/recipe.spec.ts',
          status: 'failed',
          message: 'expect is not defined\n    at recipe.spec.ts:1',
          assertionResults: [],
        },
      ],
    });

    expect((await check()).issues).toMatchObject([
      {
        type: 'failing-test',
        message: 'the file does not run: expect is not defined',
      },
    ]);
  });

  it('warns when Jest could not run the file before the migration', async () => {
    const { check } = setUp({ before: null });

    const { issues, warnings } = await check();

    expect.soft(issues).toEqual([]);
    expect.soft(warnings).toMatchObject([{ type: 'not-comparable' }]);
  });

  it('finds titles with a placeholder that Vitest does not support', async () => {
    const { check } = setUp({
      before: { 'serves {"a": 1}': 'passed' },
      after: { 'serves %p': 'passed' },
      originalContent: `it.each([{ a: 1 }])('serves %p', () => {});`,
    });

    expect((await check()).issues).toEqual([
      {
        type: 'unexpected-test',
        path: 'apps/my-app/src/recipe.spec.ts',
        message:
          '"serves %p" has a placeholder that Vitest does not support: use %j instead of %p',
      },
    ]);
  });

  it('finds remaining tasks', async () => {
    const { check } = setUp({
      plan: {
        ignoredFindings: [],
        tasksByProject: new Map([
          [
            relativePath('apps/my-app'),
            [
              {
                transform: 'browser-mode-actions',
                recipe: relativePath('recipe.md'),
                files: [
                  {
                    path: relativePath('apps/my-app/src/recipe.spec.ts'),
                    findings: [
                      { line: 1, message: 'fireEvent.click' },
                      { line: 3, message: 'fireEvent.blur' },
                    ],
                  },
                ],
              },
            ],
          ],
        ]),
      },
    });

    expect((await check()).issues).toEqual([
      {
        type: 'remaining-task',
        path: 'apps/my-app/src/recipe.spec.ts',
        message:
          'browser-mode-actions: 1 (fireEvent.click), 3 (fireEvent.blur)',
      },
    ]);
  });

  it('shows ignored findings to the user', async () => {
    const { check } = setUp({
      plan: {
        ignoredFindings: [
          {
            line: 2,
            path: relativePath('apps/my-app/src/recipe.spec.ts'),
            reason: 'no equivalent',
            transform: 'browser-mode-actions',
          },
        ],
        tasksByProject: new Map(),
      },
    });

    const { issues, warnings } = await check();

    expect.soft(issues).toEqual([]);
    expect.soft(warnings).toMatchObject([
      {
        type: 'ignored-finding',
        message: 'line 2: browser-mode-actions ignored because "no equivalent"',
      },
    ]);
  });

  it('warns about renamed tests', async () => {
    const { check } = setUp({
      before: { 'serves {"a": 1, "b": 2}': 'passed' },
      after: { 'serves {"b":2,"a":1}': 'passed' },
      originalContent: `it.each([{ b: 2, a: 1 }])('serves %p', () => {});`,
    });

    const { issues, warnings } = await check();

    expect.soft(issues).toEqual([]);
    expect.soft(warnings).toEqual([
      {
        type: 'renamed-test',
        path: 'apps/my-app/src/recipe.spec.ts',
        message: '"serves {"a": 1, "b": 2}" is now "serves {"b":2,"a":1}"',
      },
    ]);
  });

  it('warns about lost `act` calls', async () => {
    const { check } = setUp({
      before: { cooks: 'passed' },
      after: { cooks: 'passed' },
      originalContent: `it('cooks', () => { act(() => notify()); expect(1).toBe(1); });`,
      content: `it('cooks', () => { notify(); expect(1).toBe(1); });`,
    });

    const { issues, warnings } = await check();

    expect.soft(issues).toEqual([]);
    expect.soft(warnings).toMatchObject([
      {
        type: 'lost-act',
        message: expect.stringContaining(
          '"cooks" had 1 `act` calls, and now has 0',
        ),
      },
    ]);
  });

  it('finds snapshots that Vitest wrote instead of comparing', async () => {
    const { check } = setUp({
      snapshot: `exports[\`recipe cooks 1\`] = \`1\`;

exports[\`recipe > cooks 1\`] = \`2\`;
`,
    });

    expect((await check()).issues).toMatchObject([
      {
        type: 'duplicate-snapshot',
        path: 'apps/my-app/__snapshots__/recipe.spec.ts.snap',
        message: expect.stringContaining('the value is different'),
      },
    ]);
  });

  it('checks a single project', async () => {
    const { check } = setUp({ after: {} });

    expect
      .soft((await check({ projectFilter: 'my-app' })).issues)
      .toHaveLength(1);
    expect
      .soft((await check({ projectFilter: 'apps/my-app' })).issues)
      .toHaveLength(1);
    await expect
      .soft(check({ projectFilter: 'nope' }))
      .rejects.toThrow('There are no tests in project "nope"');
  });
});

type Tests = Record<string, TestStatus>;

function setUp({
  before = { cooks: 'passed', serves: 'passed' },
  after = { cooks: 'passed', serves: 'passed' },
  content = TWO_TESTS,
  originalContent = TWO_TESTS,
  fileName = 'src/recipe.spec.ts',
  plan = { ignoredFindings: [], tasksByProject: new Map() },
  snapshot = '',
}: {
  before?: Tests | null;
  after?: Tests;
  content?: string;
  /** Content before the migration. */
  originalContent?: string;
  fileName?: string;
  plan?: AgentPlan;
  snapshot?: string;
} = {}) {
  const originalPath = relativePath('apps/my-app/src/recipe.spec.ts');
  const reportPath = relativePath('.vitestify/test-reports/apps__my-app.json');
  const fileSystem = new FileSystemFake();
  fileSystem.configure({
    [relativePath(`apps/my-app/${fileName}`)]: content,
    [reportPath]: JSON.stringify({
      startTime: 1_000,
      testResults: [
        {
          name: `/workspace/apps/my-app/${fileName}`,
          status: 'passed',
          assertionResults: toTests(after).map(({ name, status }) => ({
            fullName: name,
            status,
          })),
        },
      ],
    }),
  });
  const workspace = createTestingWorkspace(
    WorkspaceMother.withApp('my-app')
      .withFile(
        WorkspaceFileMother.testFile({
          appName: 'my-app',
          content,
          fileName,
        }).build(),
      )
      .withFile(
        WorkspaceFileMother.snapshotFile({
          appName: 'my-app',
          content: snapshot,
          fileName: 'recipe.spec.ts.snap',
        }).build(),
      ),
  );

  return {
    fileSystem,
    check: ({
      projectFilter,
    }: { projectFilter?: string } = {}): Promise<CheckResult> =>
      new Checker({ fileSystem }).check({
        baseline: {
          version: 1,
          files: [
            {
              id: testFileId(originalPath),
              path: originalPath,
              tests: before === null ? null : toTests(before),
              staticTests: findStaticTests({
                content: originalContent,
                path: originalPath,
              }),
            },
          ],
        },
        plan,
        projectFilter,
        workspace,
      }),
    writeReport: (report: { testResults: unknown[] }) =>
      fileSystem.writeFile(
        reportPath,
        JSON.stringify({ startTime: 1_000, ...report }),
      ),
  };
}

function toTests(tests: Tests): BaselineTest[] {
  return Object.entries(tests).map(([name, status]) => ({ name, status }));
}
