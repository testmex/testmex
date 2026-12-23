import { basename, dirname, join } from 'node:path/posix';
import { stripVTControlCharacters } from 'node:util';
import type { JsonTestReport } from '../../../../core/models/test-report';
import type { ActivityStep } from '../../../../core/models/progress-tracker/activity-step';
import {
  relativePath,
  type RelativePath,
} from '../../../../core/models/relative-path';
import type {
  RollbackResult,
  RolledBackFile,
  TestFailure,
  TransformOptions,
  VerifyOptions,
} from '../../../../core/models/transform';
import {
  defineTransform,
  type Transform,
  type VerifyResult,
} from '../../../../core/models/transform';
import { HUNG_FILE_PREFIX } from '../../../../infra/hang-guard-reporter';
import { fileTags } from '../../../core/identifiers';
import { renameJestToSpecFile, renameSpecToJestFile } from '../../jest-core';
import { getSnapshotPath, isJestSnapshot } from '../../snapshots';
import { jestDoneTransform } from './jest-done/jest-done.transform';
import { jestEachTitleTransform } from './jest-each-title/jest-each-title.transform';
import { jestFocusSkipShorthandTransform } from './jest-focus-skip-shorthand/jest-focus-skip-shorthand.transform';
import { jestGlobalsImportTransform } from './jest-globals-import/jest-globals-import.transform';
import { jestMockTransform } from './jest-mock/jest-mock.transform';
import { jestSetMockTransform } from './jest-set-mock/jest-set-mock.transform';
import { jestSetTimeoutTransform } from './jest-set-timeout/jest-set-timeout.transform';
import { jestTypesTransform } from './jest-types/jest-types.transform';
import { jestViTransform } from './jest-vi/jest-vi.transform';
import { renameJestToSpecTransform } from './rename-jest-to-spec/rename-jest-to-spec.transform';
import { snapTransform } from './snap/snap.transform';
import { vitestImportsTransform } from './vitest-imports/vitest-imports.transform';

const JEST_TEST_TRANSFORMS = [
  jestGlobalsImportTransform,
  jestDoneTransform,
  jestEachTitleTransform,
  jestMockTransform,
  jestSetMockTransform,
  jestSetTimeoutTransform,
  jestTypesTransform,
  jestViTransform,
  jestFocusSkipShorthandTransform,
  snapTransform,
  vitestImportsTransform,
  renameJestToSpecTransform,
] as const satisfies readonly Transform[];

/* From Vitest 5, the JSON reporter writes to this file instead of stdout. */
const VITEST_JSON_REPORT_PATH = '.vitest/json/output.json';
const VITEST_JSON_REPORT_MESSAGE = 'JSON report written to';

const VITEST_IMPORT_PATTERN = /from\s+['"]vitest(?:\/[\w-]+)?['"]/;

/* This is an entry point of the build: see `vite.config.mts`. */
export const HANG_GUARD_REPORTER_PATH = join(
  import.meta.dirname.replaceAll('\\', '/'),
  'hang-guard-reporter.js',
);
const HUNG_FILE_MESSAGE = 'Vitest never ends with this file';

const MAX_FAILURES_PER_FILE = 5;
const MAX_FAILURE_MESSAGE_LINES = 12;

export const jestTestTransform = defineTransform({
  name: 'jest-test',
  apply: async (options) => {
    const { progressStep } = options;
    const originalContents = await _captureOriginalContents(options);
    const originalSnapshots = await _captureOriginalSnapshots({
      ...options,
      testPaths: [...originalContents.keys()],
    });

    for (const transform of JEST_TEST_TRANSFORMS) {
      await transform.apply({
        ...options,
        progressStep: progressStep.createChildTransform({
          name: transform.name,
        }),
      });
    }

    return {
      verify: (verifyOptions) =>
        _verify({
          ...options,
          ...verifyOptions,
          originalContents,
          originalSnapshots,
        }),
    };
  },
});

async function _captureOriginalContents({
  workspace,
}: TransformOptions): Promise<Map<RelativePath, string>> {
  const testPaths = workspace.files
    .filter((file) => file.tags.includes(fileTags.test))
    .map((file) => file.path);
  const originalContents = new Map<RelativePath, string>();

  for (const testPath of testPaths) {
    const content = await workspace.tree.maybeReadFile(testPath);
    const finalPath = renameJestToSpecFile(testPath) ?? testPath;

    /* Files that are already on Vitest have no Jest version to go back to. */
    if (content !== null && !VITEST_IMPORT_PATTERN.test(content)) {
      originalContents.set(finalPath, content);
    }
  }

  return originalContents;
}

async function _captureOriginalSnapshots({
  testPaths,
  workspace,
}: Pick<TransformOptions, 'workspace'> & {
  testPaths: RelativePath[];
}): Promise<Map<RelativePath, string>> {
  const originalSnapshots = new Map<RelativePath, string>();

  for (const testPath of testPaths) {
    const content = await workspace.tree.maybeReadFile(
      getSnapshotPath(testPath),
    );
    /* When resuming, the snapshot of a rolled back test is already migrated. */
    if (content !== null && isJestSnapshot(content)) {
      originalSnapshots.set(testPath, content);
    }
  }

  return originalSnapshots;
}

async function _verify(
  options: TransformOptions &
    VerifyOptions & {
      originalContents: ReadonlyMap<RelativePath, string>;
      originalSnapshots: ReadonlyMap<RelativePath, string>;
    },
): Promise<void | VerifyResult> {
  const { originalContents, workspace } = options;
  if (originalContents.size === 0) {
    return;
  }

  const vitestConfigPaths = workspace.files
    .filter((file) => file.tags.includes(fileTags.vitestConfig))
    .map((file) => file.path);

  if (vitestConfigPaths.length === 0) {
    return;
  }

  const testPaths = Array.from(originalContents.keys());
  const failedTests = new Map<RelativePath, TestFailure[]>();

  for (const configPath of vitestConfigPaths) {
    const report = await _runVitest(configPath, options);

    for (const result of report.testResults.filter(
      ({ status }) => status === 'failed',
    )) {
      for (const path of testPaths.filter((path) =>
        result.name.endsWith(path),
      )) {
        failedTests.set(path, _parseFailures(result));
      }
    }
  }

  if (failedTests.size === 0) {
    return;
  }

  return {
    rollback: ({ activityStep }) =>
      _rollback({ ...options, activityStep, failedTests }),
  };
}

function _parseFailures(
  result: JsonTestReport['testResults'][number],
): TestFailure[] {
  const testFailures = (result.assertionResults ?? [])
    .filter(({ status }) => status === 'failed')
    .slice(0, MAX_FAILURES_PER_FILE)
    .map(({ fullName, failureMessages }) => ({
      test: fullName,
      message: _truncateMessage(failureMessages?.[0] ?? ''),
    }));

  return testFailures.length > 0
    ? testFailures
    : [{ test: null, message: _truncateMessage(result.message ?? '') }];
}

/** Agents do not need the frames of the test runner. */
function _truncateMessage(message: string): string {
  return stripVTControlCharacters(message)
    .split('\n')
    .filter((line) => !/^\s+at .*(?:node_modules|<anonymous>)/.test(line))
    .slice(0, MAX_FAILURE_MESSAGE_LINES)
    .join('\n')
    .trim();
}

async function _runVitest(
  configPath: RelativePath,
  { activityStep, commandRunner, workspace }: TransformOptions & VerifyOptions,
): Promise<VitestJsonReport> {
  const command = [
    'npx',
    'vitest',
    'run',
    '--reporter=json',
    `--reporter=${HANG_GUARD_REPORTER_PATH}`,
    '--config',
    basename(configPath),
  ];
  const cwd = relativePath(dirname(configPath));
  const childStep = activityStep.createChildStep(
    `npx vitest run (cwd: ${cwd})`,
  );

  try {
    const output = await commandRunner.run(command, {
      cwd,
      ignoreExitCode: true,
    });
    const { hungFiles, reportOutput } = _extractHungFiles(output);
    const report = await _readVitestReport({
      cwd,
      output: reportOutput,
      workspace,
    });
    childStep.done();
    return _failHungFiles({ hungFiles, report });
  } catch (error) {
    childStep.fail();
    throw error;
  }
}

/** Before Vitest 5, the rest of the output is the report. */
function _extractHungFiles(output: string): {
  hungFiles: string[];
  reportOutput: string;
} {
  const lines = output.split('\n');
  return {
    hungFiles: lines
      .filter((line) => line.startsWith(HUNG_FILE_PREFIX))
      .map((line) => line.slice(HUNG_FILE_PREFIX.length).trim()),
    reportOutput: lines
      .filter((line) => !line.startsWith(HUNG_FILE_PREFIX))
      .join('\n'),
  };
}

/** Their tests can pass, but Vitest would never end. */
function _failHungFiles({
  hungFiles,
  report,
}: {
  hungFiles: string[];
  report: VitestJsonReport;
}): VitestJsonReport {
  return {
    ...report,
    testResults: [
      ...report.testResults.filter(({ name }) => !hungFiles.includes(name)),
      ...hungFiles.map((name) => ({
        name,
        status: 'failed',
        message: HUNG_FILE_MESSAGE,
      })),
    ],
  };
}

async function _readVitestReport({
  cwd,
  output,
  workspace,
}: Pick<TransformOptions, 'workspace'> & {
  cwd: RelativePath;
  output: string;
}): Promise<VitestJsonReport> {
  /* Checking the message makes sure that we never read a stale report. */
  if (!output.includes(VITEST_JSON_REPORT_MESSAGE)) {
    return JSON.parse(output) as VitestJsonReport;
  }

  const reportPath = relativePath(join(cwd, VITEST_JSON_REPORT_PATH));
  const report =
    await workspace.tree.maybeReadJsonFile<VitestJsonReport>(reportPath);
  if (report === null) {
    throw new Error(`Vitest report not found at ${reportPath}`);
  }
  return report;
}

async function _rollback({
  activityStep,
  failedTests,
  originalContents,
  originalSnapshots,
  workspace,
}: Pick<TransformOptions, 'workspace'> & {
  activityStep: ActivityStep;
  failedTests: ReadonlyMap<RelativePath, TestFailure[]>;
  originalContents: ReadonlyMap<RelativePath, string>;
  originalSnapshots: ReadonlyMap<RelativePath, string>;
}): Promise<RollbackResult> {
  const rolledBackFiles: RolledBackFile[] = [];

  for (const [failedTestPath, failures] of failedTests) {
    const jestPath = renameSpecToJestFile(failedTestPath);
    const originalContent = originalContents.get(failedTestPath);

    if (jestPath === null || originalContent === undefined) {
      continue;
    }

    rolledBackFiles.push({
      path: jestPath,
      attemptPath: failedTestPath,
      attempt: (await workspace.tree.maybeReadFile(failedTestPath)) ?? '',
      failures,
    });
    await workspace.tree.write(jestPath, originalContent);
    const originalSnapshot = originalSnapshots.get(failedTestPath);
    if (originalSnapshot !== undefined) {
      /* The migrated snapshot stays: this is what the attempt needs. */
      await workspace.tree.write(getSnapshotPath(jestPath), originalSnapshot);
    }
    workspace.delete(failedTestPath);
  }

  await workspace.tree.commit();

  activityStep.done(`rolled back ${failedTests.size} file(s)`);

  return { rolledBackFiles };
}

export type VitestJsonReport = JsonTestReport;
