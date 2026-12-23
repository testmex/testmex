import { basename, dirname } from 'node:path/posix';
import { handoffPaths } from '../core/domain/handoff-paths';
import type { ReadonlyWorkspace } from '../core/domain/workspace';
import { relativePath, type RelativePath } from '../core/models/relative-path';
import {
  testFileId,
  toTestStatus,
  type BaselineFile,
  type TestBaseline,
} from '../core/models/test-baseline';
import {
  isReportedFile,
  type JsonTestReport,
} from '../core/models/test-report';
import type { CommandRunner } from '../core/ports/command-runner';
import type { FileSystem } from '../core/ports/file-system';
import { findStaticTests } from '../infra/ast/static-tests';
import { fileTags } from '../packs/core/identifiers';
import { definesJestProjects } from '../packs/jest/jest-ast-utils';

export class BaselineRecorder {
  private readonly _commandRunner: CommandRunner;
  private readonly _fileSystem: FileSystem;
  private readonly _log: (message: string) => void;

  constructor(args: {
    commandRunner: CommandRunner;
    fileSystem: FileSystem;
    log: (message: string) => void;
  }) {
    this._commandRunner = args.commandRunner;
    this._fileSystem = args.fileSystem;
    this._log = args.log;
  }

  /**
   * Records the tests as they are before the migration.
   *
   * This is done only once: re-running vitestify is how a migration is resumed
   * and must not make a partially migrated workspace the new reference.
   */
  async recordIfMissing(workspace: ReadonlyWorkspace): Promise<void> {
    if (
      (await this._fileSystem.maybeReadFile(handoffPaths.baseline)) !== null
    ) {
      this._log(`Using the existing baseline (${handoffPaths.baseline})`);
      return;
    }

    const reports: JsonTestReport[] = [];
    for (const configPath of await this._findJestConfigs(workspace)) {
      this._log(`Recording Jest baseline of ${dirname(configPath)}`);
      const report = await this._runJest(configPath);
      if (report !== null) {
        reports.push(report);
      }
    }

    const files: BaselineFile[] = [];
    for (const { path, tags } of workspace.files) {
      const content = tags.includes(fileTags.test)
        ? await workspace.tree.maybeReadFile(path)
        : null;
      if (content === null) {
        continue;
      }

      files.push({
        id: testFileId(path),
        path,
        tests: _findReportedTests({ path, reports }),
        staticTests: findStaticTests({ content, path }),
      });
    }

    await this._fileSystem.writeFile(
      handoffPaths.baseline,
      JSON.stringify({ version: 1, files } satisfies TestBaseline, null, 2),
    );

    const testCount = files.reduce(
      (count, { tests }) => count + (tests?.length ?? 0),
      0,
    );
    this._log(`Baseline: ${testCount} tests in ${files.length} files`);

    const unknownFiles = files.filter(({ tests }) => tests === null);
    if (unknownFiles.length > 0) {
      this._log(
        `⚠️ Jest did not run these files, so their tests can't be compared by name:\n${unknownFiles
          .map(({ path }) => `  - ${path}`)
          .join('\n')}`,
      );
    }
  }

  private async _findJestConfigs(
    workspace: ReadonlyWorkspace,
  ): Promise<RelativePath[]> {
    const configPaths: RelativePath[] = [];

    for (const { path, tags } of workspace.files) {
      if (!tags.includes(fileTags.jestConfig)) {
        continue;
      }

      /* Skip aggregators, otherwise projects would run twice. */
      const content = await workspace.tree.maybeReadFile(path);
      if (content !== null && !definesJestProjects(content)) {
        configPaths.push(path);
      }
    }

    return configPaths;
  }

  private async _runJest(
    configPath: RelativePath,
  ): Promise<JsonTestReport | null> {
    try {
      return JSON.parse(
        await this._commandRunner.run(
          [
            'npx',
            'jest',
            '--ci',
            '--json',
            '--coverage=false',
            '--config',
            basename(configPath),
          ],
          { cwd: relativePath(dirname(configPath)), ignoreExitCode: true },
        ),
      ) as JsonTestReport;
    } catch (error) {
      this._log(
        `⚠️ Could not run Jest with ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }
}

function _findReportedTests({
  path,
  reports,
}: {
  path: RelativePath;
  reports: JsonTestReport[];
}): BaselineFile['tests'] {
  const results = reports
    .flatMap(({ testResults }) => testResults)
    .filter(({ name }) => isReportedFile(name, path))
    .flatMap(({ assertionResults }) => assertionResults ?? []);

  return results.length === 0
    ? null
    : results.map(({ fullName, status }) => ({
        name: fullName,
        status: toTestStatus(status),
      }));
}
