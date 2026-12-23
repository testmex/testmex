import { handoffPaths } from '../core/domain/handoff-paths';
import type { Handoff } from '../core/models/handoff';
import type { CommandRunner } from '../core/ports/command-runner';
import type { FileSystem } from '../core/ports/file-system';
import { isDone } from './handoff-writer';

/**
 * Runs the tests of projects that do not need an agent, so that the check has
 * their reports without asking the agent to look into these projects.
 */
export class DoneProjectsTester {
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

  async test({ projects }: Handoff): Promise<void> {
    for (const project of projects) {
      if (
        !isDone(project) ||
        project.testCommand === null ||
        project.migrated.length === 0
      ) {
        continue;
      }

      try {
        await this._commandRunner.run(project.testCommand, {
          cwd: project.path,
        });
      } catch {
        /* The report can't be trusted as it does not tell about unhandled
         * errors. Without it, the check asks to run the tests. */
        await this._fileSystem.deleteFile(
          handoffPaths.testReport(project.path),
        );
        this._log(
          `⚠️ Vitest fails in ${project.path}: ${project.testCommand.join(' ')}`,
        );
      }
    }
  }
}
