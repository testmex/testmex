import { findFileProject } from '../core/domain/find-file-project';
import { handoffPaths } from '../core/domain/handoff-paths';
import type { FileInfo, ReadonlyWorkspace } from '../core/domain/workspace';
import type {
  CheckIssue,
  CheckIssueType,
  CheckResult,
} from '../core/models/check-result';
import type { RelativePath } from '../core/models/relative-path';
import {
  testFileId,
  toTestStatus,
  type BaselineFile,
  type TestBaseline,
} from '../core/models/test-baseline';
import {
  isReportedFile,
  normalizeTestName,
  type JsonTestFileResult,
  type JsonTestReport,
} from '../core/models/test-report';
import type { FileSystem } from '../core/ports/file-system';
import { findStaticTests } from '../infra/ast/static-tests';
import { fileTags } from '../packs/core/identifiers';
import { renameJestToSpecFile } from '../packs/jest/jest-core';
import { findDuplicateSnapshots } from '../packs/jest/snapshots';
import { formatFindings, type AgentPlan } from './agent-task-planner';
import { compareTests, findWeakenedTests } from './compare-tests';

const FILE_TAGS_IMPACTING_TESTS = [
  fileTags.code,
  fileTags.test,
  fileTags.vitestConfig,
];

/**
 * Checks that a migration is complete and did not lose anything.
 *
 * This does not run tests: it reads the reports of the runs made by the agent.
 * A failing test would be caught by the CI anyway. A test that disappeared,
 * that is skipped, or that asserts less would not.
 */
export class Checker {
  private readonly _fileSystem: FileSystem;

  constructor(args: { fileSystem: FileSystem }) {
    this._fileSystem = args.fileSystem;
  }

  async check({
    baseline,
    plan,
    projectFilter,
    workspace,
  }: {
    baseline: TestBaseline;
    plan: AgentPlan;
    /** Project name or path. */
    projectFilter?: string;
    workspace: ReadonlyWorkspace;
  }): Promise<CheckResult> {
    const collector = new IssueCollector();
    const projects = this._groupByProject({ baseline, workspace }).filter(
      ({ name, path }) =>
        projectFilter === undefined ||
        projectFilter === name ||
        projectFilter === path,
    );
    if (projectFilter !== undefined && projects.length === 0) {
      throw new Error(`There are no tests in project "${projectFilter}"`);
    }

    for (const project of projects) {
      await this._checkProject({ collector, project, workspace });

      for (const { files, transform } of plan.tasksByProject.get(
        project.path,
      ) ?? []) {
        for (const { findings, path } of files) {
          collector.issue(
            'remaining-task',
            path,
            `${transform}: ${formatFindings(findings)}`,
          );
        }
      }
    }

    const files = projects.flatMap((project) => project.files);
    for (const { line, path, reason, transform } of plan.ignoredFindings) {
      if (files.some((file) => file.path === path)) {
        collector.warning(
          'ignored-finding',
          path,
          `line ${line}: ${transform} ignored because "${reason}"`,
        );
      }
    }

    return collector.build();
  }

  private _groupByProject({
    baseline,
    workspace,
  }: {
    baseline: TestBaseline;
    workspace: ReadonlyWorkspace;
  }): CheckedProject[] {
    const projects = new Map<RelativePath, CheckedProject>();

    for (const file of workspace.files) {
      const { name, path } = findFileProject(file);
      const project = projects.get(path) ?? {
        name,
        path,
        files: [],
        baselineFiles: [],
      };
      project.files.push(file);
      projects.set(path, project);
    }

    for (const baselineFile of baseline.files) {
      /* The file might not exist anymore, so we can't rely on its project. */
      const project = [...projects.values()]
        .filter(
          ({ path }) =>
            path === '.' || baselineFile.path.startsWith(`${path}/`),
        )
        .sort((a, b) =>
          a.path === '.'
            ? 1
            : b.path === '.'
              ? -1
              : b.path.length - a.path.length,
        )[0];
      project?.baselineFiles.push(baselineFile);
    }

    return [...projects.values()].filter(
      ({ baselineFiles }) => baselineFiles.length > 0,
    );
  }

  private async _checkProject({
    collector,
    project,
    workspace,
  }: {
    collector: IssueCollector;
    project: CheckedProject;
    workspace: ReadonlyWorkspace;
  }): Promise<void> {
    const report = await this._readReport({ collector, project });
    await this._checkSnapshots({ collector, project, workspace });

    for (const baselineFile of project.baselineFiles) {
      collector.countBefore(baselineFile.tests?.length ?? 0);

      const candidates = project.files.filter(
        ({ path, tags }) =>
          tags.includes(fileTags.test) && testFileId(path) === baselineFile.id,
      );
      const file = candidates.find(
        ({ path }) => renameJestToSpecFile(path) === null,
      );
      const jestFile = candidates.find(
        ({ path }) => renameJestToSpecFile(path) !== null,
      );

      if (jestFile !== undefined) {
        collector.issue(
          'still-on-jest',
          jestFile.path,
          file === undefined
            ? 'not migrated yet'
            : `delete it as ${file.path} replaces it`,
        );
      }

      if (file === undefined) {
        if (jestFile === undefined) {
          collector.issue(
            'missing-file',
            baselineFile.path,
            `the file is gone with its ${baselineFile.tests?.length ?? baselineFile.staticTests.length} tests`,
          );
        }
        continue;
      }

      const content = await workspace.tree.maybeReadFile(file.path);
      const staticTests = {
        before: baselineFile.staticTests,
        after: findStaticTests({ content: content ?? '', path: file.path }),
      };
      for (const { after, before, name } of findWeakenedTests({
        ...staticTests,
        count: 'actCount',
      })) {
        /* This is fine if what follows can't pass before the update. */
        collector.warning(
          'lost-act',
          file.path,
          `"${name}" had ${before} \`act\` calls, and now has ${after}: make sure that no assertion passes just because the update is not rendered yet`,
        );
      }
      for (const { after, before, name } of findWeakenedTests({
        ...staticTests,
        count: 'assertionCount',
      })) {
        collector.issue(
          'weakened-test',
          file.path,
          `"${name}" had ${before} assertions, and now has ${after}`,
        );
      }

      if (report !== null) {
        _checkFileResults({
          baselineFile,
          collector,
          path: file.path,
          results: report.testResults.filter(({ name }) =>
            isReportedFile(name, file.path),
          ),
        });
      }
    }
  }

  private async _checkSnapshots({
    collector,
    project,
    workspace,
  }: {
    collector: IssueCollector;
    project: CheckedProject;
    workspace: ReadonlyWorkspace;
  }): Promise<void> {
    for (const { path, tags } of project.files) {
      const content = tags.includes(fileTags.snapshot)
        ? await workspace.tree.maybeReadFile(path)
        : null;

      for (const { hasSameValue, jestKey } of findDuplicateSnapshots(
        content ?? '',
      )) {
        collector.issue(
          'duplicate-snapshot',
          path,
          `Vitest wrote "${jestKey}" again instead of comparing it, and the value is ${hasSameValue ? 'the same: delete the one from Jest' : 'different: check why, then delete the one from Jest'}`,
        );
      }
    }
  }

  private async _readReport({
    collector,
    project,
  }: {
    collector: IssueCollector;
    project: CheckedProject;
  }): Promise<JsonTestReport | null> {
    const reportPath = handoffPaths.testReport(project.path);
    const content = await this._fileSystem.maybeReadFile(reportPath);
    if (content === null) {
      collector.issue(
        'missing-report',
        project.path,
        `run the test command of the project to create ${reportPath}`,
      );
      return null;
    }

    const report = JSON.parse(content) as JsonTestReport;
    const modifiedPath = await this._findFileModifiedSince({
      files: project.files,
      time: report.startTime ?? 0,
    });
    if (modifiedPath !== null) {
      collector.issue(
        'stale-report',
        project.path,
        `run the test command of the project again as ${modifiedPath} changed since`,
      );
    }

    return report;
  }

  private async _findFileModifiedSince({
    files,
    time,
  }: {
    files: FileInfo[];
    time: number;
  }): Promise<RelativePath | null> {
    for (const { path, tags } of files) {
      if (!FILE_TAGS_IMPACTING_TESTS.some((tag) => tags.includes(tag))) {
        continue;
      }

      const modifiedTime = await this._fileSystem.maybeGetModifiedTime(path);
      if (modifiedTime !== null && modifiedTime > time) {
        return path;
      }
    }

    return null;
  }
}

interface CheckedProject {
  name?: string;
  path: RelativePath;
  files: FileInfo[];
  baselineFiles: BaselineFile[];
}

function _checkFileResults({
  baselineFile,
  collector,
  path,
  results,
}: {
  baselineFile: BaselineFile;
  collector: IssueCollector;
  path: RelativePath;
  results: JsonTestFileResult[];
}): void {
  if (results.length === 0) {
    collector.issue('missing-test', path, 'Vitest did not run this file');
    return;
  }

  /* There are many results when the file runs in many browsers or projects.
   * Tests must be the same in each of them. */
  results.forEach((result, index) => {
    const tests = (result.assertionResults ?? []).map(
      ({ fullName, status }) => ({
        name: fullName,
        status: toTestStatus(status),
      }),
    );

    if (index === 0) {
      collector.countAfter(tests.length);
    }

    if (tests.length === 0) {
      collector.issue(
        'failing-test',
        path,
        `the file does not run: ${result.message?.split('\n')[0] ?? ''}`,
      );
      return;
    }

    if (baselineFile.tests === null) {
      collector.warning(
        'not-comparable',
        path,
        `Jest did not run this file before the migration. Vitest runs ${tests.length} tests, the source code had ${baselineFile.staticTests.length}`,
      );
      _checkStatuses({
        collector,
        path,
        tests: tests.map((after) => ({ after, before: null })),
      });
      return;
    }

    const { matched, missing, unexpected } = compareTests({
      before: baselineFile.tests,
      after: tests,
      staticTests: baselineFile.staticTests,
    });
    for (const { name } of missing) {
      collector.issue('missing-test', path, `"${name}" is gone`);
    }
    for (const { name } of unexpected) {
      collector.issue(
        'unexpected-test',
        path,
        `"${name}" was not there before the migration`,
      );
    }
    for (const { after, before } of matched) {
      const name = normalizeTestName(before.name);
      if (name !== after.name) {
        collector.warning(
          'renamed-test',
          path,
          `"${name}" is now "${after.name}"`,
        );
      }
    }
    _checkStatuses({ collector, path, tests: matched });
  });
}

function _checkStatuses({
  collector,
  path,
  tests,
}: {
  collector: IssueCollector;
  path: RelativePath;
  tests: Array<{
    before: { name: string; status: string } | null;
    after: { name: string; status: string };
  }>;
}): void {
  for (const { after, before } of tests) {
    if (/%p/.test(after.name) && !(before && /%p/.test(before.name))) {
      collector.issue(
        'unexpected-test',
        path,
        `"${after.name}" has a placeholder that Vitest does not support: use %j instead of %p`,
      );
    }

    if (after.status === 'failed') {
      const message = `"${after.name}" fails`;
      if (before?.status === 'failed') {
        collector.warning('failing-test', path, `${message}, as on Jest`);
      } else {
        collector.issue('failing-test', path, message);
      }
    }

    if (after.status === 'skipped' && before?.status !== 'skipped') {
      collector.issue('skipped-test', path, `"${after.name}" is skipped`);
    }
  }
}

class IssueCollector {
  private readonly _issues: CheckIssue[] = [];
  private readonly _warnings: CheckIssue[] = [];
  private readonly _testCount = { before: 0, after: 0 };

  issue(type: CheckIssueType, path: RelativePath, message: string): void {
    this._issues.push({ type, path, message });
  }

  warning(type: CheckIssueType, path: RelativePath, message: string): void {
    this._warnings.push({ type, path, message });
  }

  countBefore(count: number): void {
    this._testCount.before += count;
  }

  countAfter(count: number): void {
    this._testCount.after += count;
  }

  build(): CheckResult {
    return {
      issues: this._issues,
      warnings: this._warnings,
      testCount: this._testCount,
    };
  }
}
