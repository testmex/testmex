import { describe, expect, it } from 'vitest';
import type { Workspace } from '../../../../core/domain/workspace';
import { relativePath } from '../../../../core/models/relative-path';
import {
  createTestingWorkspace,
  WorkspaceFileMother,
  WorkspaceMother,
} from '../../../../core/models/workspace.mother';
import { CommandRunnerFake } from '../../../../core/ports/command-runner.fake';
import { Analyzer } from '../../../../pipeline/analyzer';
import { Transformer } from '../../../../pipeline/transformer';
import { ProgressTracker } from '../../../../core/models/progress-tracker';
import { runTransform } from '../../../../testing/run-transform';
import { fileTags } from '../../../core/identifiers';
import { findingTypes } from '../../identifiers';
import jestPack from '../../index';
import {
  HANG_GUARD_REPORTER_PATH,
  jestTestTransform,
  VitestJsonReport,
} from './jest-test.transform';

describe('jest-test', () => {
  it('does not transform a test file tagged as jest setup', async () => {
    const content = `\
import { jest } from '@jest/globals';
jest.mock('./foo');
`;

    expect(await _transformSetupTestFile(content)).toBe(`\
import { jest } from '@jest/globals';
jest.mock('./foo');
`);
  });

  it('verify returns VerifyResult with rollback on failure', async () => {
    const { commandRunner, workspace } = await _setupVerifyWorkspace();

    const result = await jestTestTransform.apply({
      workspace,
      commandRunner,
      progressStep: _createJestTestTransformStep(),
    });
    const progressTracker = new ProgressTracker();
    const activityStep = progressTracker
      .beginTransforming({ transformCount: 1 })
      .createActivityStep('Verifying');
    const verifyResult = await result?.verify({
      activityStep,
    });

    expect.soft(verifyResult?.rollback).toBeDefined();
    expect.soft(progressTracker.snapshot().phases[0]?.steps[0]).toMatchObject({
      kind: 'activity',
      message: 'Verifying',
      childSteps: [
        {
          kind: 'child',
          message: 'npx vitest run (cwd: apps/my-app)',
          status: 'done',
        },
      ],
    });
  });

  it('rollback reverts only failed files', async () => {
    const { commandRunner, workspace } = await _setupVerifyWorkspace();

    const result = await jestTestTransform.apply({
      workspace,
      commandRunner,
      progressStep: _createJestTestTransformStep(),
    });

    const verifyResult = await result?.verify({
      activityStep: _createActivityStep('Verifying'),
    });
    await verifyResult?.rollback({
      activityStep: _createActivityStep('Rolling back'),
    });

    expect
      .soft(
        await workspace.tree.maybeReadFile(
          relativePath('apps/my-app/src/failing.spec.ts'),
        ),
      )
      .toBeNull();

    expect
      .soft(
        await workspace.tree.maybeReadFile(
          relativePath('apps/my-app/src/failing.jest.cts'),
        ),
      )
      .toBe('expect(jest.fn()).toHaveBeenCalledWith(42);');

    expect
      .soft(
        await workspace.tree.maybeReadFile(
          relativePath('apps/my-app/src/passing.spec.ts'),
        ),
      )
      .toContain(`expect(vi.fn()).not.toHaveBeenCalled();`);
  });

  it('rollback keeps the snapshot for Jest, and the migrated one for the attempt', async () => {
    const { commandRunner, workspace } = await _setupVerifyWorkspace({
      failingContent: `describe('a', () => { it('fails', () => { expect(jest.fn()).toMatchSnapshot(); }); });`,
    });
    const jestSnapshot = `\
// Jest Snapshot v1, https://jestjs.io/docs/snapshot-testing

exports[\`a fails 1\`] = \`0\`;
`;
    const snapshotPath = relativePath(
      'apps/my-app/src/__snapshots__/failing.spec.ts.snap',
    );
    await workspace.tree.write(snapshotPath, jestSnapshot);
    workspace.tag(snapshotPath, fileTags.snapshot);

    const result = await jestTestTransform.apply({
      workspace,
      commandRunner,
      progressStep: _createJestTestTransformStep(),
    });
    const verifyResult = await result?.verify({
      activityStep: _createActivityStep('Verifying'),
    });
    await verifyResult?.rollback({
      activityStep: _createActivityStep('Rolling back'),
    });

    expect
      .soft(
        await workspace.tree.maybeReadFile(
          relativePath('apps/my-app/src/__snapshots__/failing.jest.cts.snap'),
        ),
      )
      .toBe(jestSnapshot);
    expect
      .soft(await workspace.tree.maybeReadFile(snapshotPath))
      .toContain('exports[`a > fails 1`] = `0`;');
  });

  it('rolls back files that block Vitest even if their tests pass', async () => {
    const { commandRunner, failingJestPath, failingSpecPath, workspace } =
      await _setupVerifyWorkspace({
        failingResult: { status: 'passed' },
        hungFile: 'src/failing.spec.ts',
      });

    const result = await jestTestTransform.apply({
      workspace,
      commandRunner,
      progressStep: _createJestTestTransformStep(),
    });
    const verifyResult = await result?.verify({
      activityStep: _createActivityStep('Verifying'),
    });
    const rollbackResult = await verifyResult?.rollback({
      activityStep: _createActivityStep('Rolling back'),
    });

    expect(rollbackResult?.rolledBackFiles).toMatchObject([
      {
        path: failingJestPath,
        attemptPath: failingSpecPath,
        failures: [{ test: null, message: 'Vitest never ends with this file' }],
      },
    ]);
  });

  it('rollback returns failures and what was attempted', async () => {
    const { commandRunner, workspace } = await _setupVerifyWorkspace({
      failingResult: {
        assertionResults: [
          {
            fullName: 'fails',
            status: 'failed',
            failureMessages: [
              `\
AssertionError: expected "spy" to be called
    at /my-workspace/apps/my-app/src/failing.spec.ts:1:1
    at file:///my-workspace/node_modules/vitest/dist/runner.js:1:1
    at new Promise (<anonymous>)`,
            ],
          },
          { fullName: 'passes', status: 'passed', failureMessages: [] },
        ],
      },
    });

    const result = await jestTestTransform.apply({
      workspace,
      commandRunner,
      progressStep: _createJestTestTransformStep(),
    });
    const verifyResult = await result?.verify({
      activityStep: _createActivityStep('Verifying'),
    });
    const rollbackResult = await verifyResult?.rollback({
      activityStep: _createActivityStep('Rolling back'),
    });

    expect(rollbackResult).toEqual({
      rolledBackFiles: [
        {
          path: 'apps/my-app/src/failing.jest.cts',
          attemptPath: 'apps/my-app/src/failing.spec.ts',
          attempt: `\
import { vi, expect } from 'vitest';
expect(vi.fn()).toHaveBeenCalledWith(42);`,
          failures: [
            {
              test: 'fails',
              message: `\
AssertionError: expected "spy" to be called
    at /my-workspace/apps/my-app/src/failing.spec.ts:1:1`,
            },
          ],
        },
      ],
    });
  });

  it('reads the report from a file as Vitest does not print it from v5', async () => {
    const { commandRunner, workspace } = await _setupVerifyWorkspace({
      reportOutput: 'file',
    });

    const result = await jestTestTransform.apply({
      workspace,
      commandRunner,
      progressStep: _createJestTestTransformStep(),
    });
    const verifyResult = await result?.verify({
      activityStep: _createActivityStep('Verifying'),
    });

    expect(verifyResult?.rollback).toBeDefined();
  });

  it('does not verify nor roll back tests that were already on Vitest', async () => {
    const { commandRunner, workspace } = await _setupVerifyWorkspace({
      failingContent: `import { expect } from 'vitest';`,
      passingContent: `import { expect } from 'vitest';`,
    });

    const result = await jestTestTransform.apply({
      workspace,
      commandRunner,
      progressStep: _createJestTestTransformStep(),
    });

    expect
      .soft(
        await result?.verify({
          activityStep: _createActivityStep('Verifying'),
        }),
      )
      .toBeUndefined();
    expect.soft(commandRunner.executedCommands()).toEqual([]);
  });

  it('records child transform steps with per-child file counts', async () => {
    const progressTracker = new ProgressTracker();
    const appName = 'my-app';
    const testPath = relativePath(`apps/${appName}/src/example.jest.ts`);

    const workspace = createTestingWorkspace(
      WorkspaceMother.withApp(appName).withFile(
        WorkspaceFileMother.testFile({
          appName,
          content: 'expect(jest.fn()).toHaveBeenCalled();',
          fileName: 'src/example.jest.ts',
        }).build(),
      ),
    );

    await _analyze(workspace, progressTracker);
    workspace.applyHeuristicResults({
      findings: [{ type: findingTypes.jestSymbol, filePath: testPath }],
    });

    await new Transformer({
      commandRunner: new CommandRunnerFake(),
      transforms: [jestTestTransform],
      progressTracker,
    }).transform(workspace);

    const jestTestStep = progressTracker
      .snapshot()
      .phases.find((phase) => phase.kind === 'transforming')
      ?.steps.find(
        (step) => step.kind === 'transform' && step.name === 'jest-test',
      );

    expect(jestTestStep).toMatchObject({
      kind: 'transform',
      name: 'jest-test',
      childTransforms: [
        { name: 'jest-globals-import', transformedFileCount: 0 },
        { name: 'jest-done', transformedFileCount: 0 },
        { name: 'jest-each-title', transformedFileCount: 0 },
        { name: 'jest-mock', transformedFileCount: 0 },
        { name: 'jest-set-mock', transformedFileCount: 0 },
        { name: 'jest-set-timeout', transformedFileCount: 0 },
        { name: 'jest-types', transformedFileCount: 0 },
        { name: 'jest-vi', transformedFileCount: 1 },
        { name: 'jest-focus-skip-shorthand', transformedFileCount: 0 },
        { name: 'snap', transformedFileCount: 0 },
        { name: 'vitest-imports', transformedFileCount: 1 },
        { name: 'rename-jest-to-spec', transformedFileCount: 0 },
      ],
    });
  });
});

async function _setupVerifyWorkspace({
  failingContent = 'expect(jest.fn()).toHaveBeenCalledWith(42);',
  failingResult = {},
  hungFile,
  passingContent = 'expect(jest.fn()).not.toHaveBeenCalled();',
  reportOutput = 'stdout',
}: {
  failingContent?: string;
  failingResult?: Partial<VitestJsonReport['testResults'][number]>;
  /** Relative to the app. */
  hungFile?: string;
  passingContent?: string;
  reportOutput?: 'file' | 'stdout';
} = {}) {
  const appName = 'my-app';
  const commandRunner = new CommandRunnerFake();
  const failingJestPath = relativePath(`apps/${appName}/src/failing.jest.cts`);
  const passingJestPath = relativePath(`apps/${appName}/src/passing.jest.cts`);
  const failingSpecPath = relativePath(`apps/${appName}/src/failing.spec.ts`);
  const passingSpecPath = relativePath(`apps/${appName}/src/passing.spec.ts`);

  const report = JSON.stringify({
    testResults: [
      {
        name: `/my-workspace/${failingSpecPath}`,
        status: 'failed',
        ...failingResult,
      },
      { name: `/my-workspace/${passingSpecPath}`, status: 'passed' },
    ],
  } satisfies VitestJsonReport);

  const workspace = createTestingWorkspace(
    WorkspaceMother.withApp(appName)
      .withFile(
        WorkspaceFileMother.file({
          appName,
          content: reportOutput === 'file' ? report : 'stale report',
          fileName: '.vitest/json/output.json',
        }).build(),
      )
      .withFile(
        WorkspaceFileMother.file({
          appName,
          content: 'export default {}',
          fileName: 'vitest.config.mts',
          tags: [fileTags.vitestConfig],
        }).build(),
      )
      .withFile(
        WorkspaceFileMother.testFile({
          appName,
          content: failingContent,
          fileName: 'src/failing.jest.cts',
        }).build(),
      )
      .withFile(
        WorkspaceFileMother.testFile({
          appName,
          content: passingContent,
          fileName: 'src/passing.jest.cts',
        }).build(),
      ),
  );

  const progressTracker = new ProgressTracker();

  await _analyze(workspace, progressTracker);

  workspace.applyHeuristicResults({
    findings: [
      { type: findingTypes.jestSymbol, filePath: failingJestPath },
      { type: findingTypes.jestSymbol, filePath: passingJestPath },
    ],
  });

  commandRunner.configure([
    {
      command: [
        'npx',
        'vitest',
        'run',
        '--reporter=json',
        `--reporter=${HANG_GUARD_REPORTER_PATH}`,
        '--config',
        'vitest.config.mts',
      ],
      cwd: relativePath('apps/my-app'),
      output:
        reportOutput === 'file'
          ? 'JSON report written to /my-workspace/apps/my-app/.vitest/json/output.json'
          : hungFile === undefined
            ? report
            : `vitestify: hung file /my-workspace/apps/${appName}/${hungFile}\n${report}`,
    },
  ]);

  return {
    commandRunner,
    failingJestPath,
    failingSpecPath,
    passingSpecPath,
    workspace,
  };
}

async function _transformSetupTestFile(content: string) {
  const appName = 'my-app';
  const filePath = 'src/test-setup.ts';

  const workspace = createTestingWorkspace(
    WorkspaceMother.withApp(appName).withFile(
      WorkspaceFileMother.file({
        appName,
        content,
        fileName: filePath,
        tags: [fileTags.code, fileTags.jestSetup],
      }).build(),
    ),
  );

  await runTransform({
    workspace,
    heuristics: jestPack.heuristics,
    transforms: [jestTestTransform],
  });

  return workspace.tree.maybeReadFile(
    relativePath(`apps/${appName}/${filePath}`),
  );
}

function _createJestTestTransformStep() {
  return new ProgressTracker()
    .beginTransforming({ transformCount: 1 })
    .createTransformStep({ name: 'jest-test' });
}

function _createActivityStep(message: string) {
  return new ProgressTracker()
    .beginTransforming({ transformCount: 1 })
    .createActivityStep(message);
}

async function _analyze(
  workspace: Workspace,
  progressTracker: ProgressTracker,
): Promise<void> {
  const analyzer = new Analyzer({
    heuristics: jestPack.heuristics,
    progressTracker,
  });
  await analyzer.analyze(workspace);
}
