import { handoffPaths } from '../core/domain/handoff-paths';
import { CommandRunnerPooled } from '../core/domain/command-runner-pooled';
import { throttleProgressSnapshot } from '../core/domain/throttle-progress-snapshot';
import type {
  AgentTransform,
  AgentTransformGroup,
} from '../core/models/agent-transform';
import type { CheckResult } from '../core/models/check-result';
import type { Handoff, HandoffOptions } from '../core/models/handoff';
import { ProgressTracker } from '../core/models/progress-tracker';
import type { Pack } from '../core/models/pack';
import type { RelativePath } from '../core/models/relative-path';
import type { TestBaseline } from '../core/models/test-baseline';
import type { CommandRunner } from '../core/ports/command-runner';
import type { FileSystem } from '../core/ports/file-system';
import type { ProgressReporter } from '../core/ports/progress-reporter';
import { FileSystemImpl } from '../infra/file-system.impl';
import { TerminalProgressReporter } from '../infra/terminal-progress-reporter';
import angularCliPack from '../packs/angular-cli';
import browserModePack from '../packs/browser-mode';
import corePack from '../packs/core';
import jestPack from '../packs/jest';
import nxPack from '../packs/nx';
import { Scanner } from '../pipeline/scanner';
import { AgentTaskPlanner } from './agent-task-planner';
import { Analyzer } from './analyzer';
import { BaselineRecorder } from './baseline-recorder';
import { Checker } from './checker';
import { DoneProjectsTester } from './done-projects-tester';
import { HandoffWriter } from './handoff-writer';
import { JestCleaner, type CleanupResult } from './jest-cleaner';
import { Transformer, type TransformerResult } from './transformer';

export class Vitestify {
  /**
   * Order is important as core pack might install some dependencies first,
   * such as vite-tsconfig-paths which must be installed before @nx/vitest.
   */
  private readonly _packs: Pack[] = [
    corePack,
    jestPack,
    angularCliPack,
    nxPack,
    browserModePack,
  ];
  private readonly _analyzer: Analyzer;
  private readonly _baselineRecorder: BaselineRecorder;
  private readonly _fileSystem: FileSystem;
  private readonly _scanner: Scanner;
  private readonly _silentScanner: Scanner;
  private readonly _commandRunner: CommandRunner;
  private readonly _doneProjectsTester: DoneProjectsTester;
  private readonly _progressReporter: ProgressReporter | null;
  private readonly _progressTracker: ProgressTracker;

  constructor({
    commandRunner = new CommandRunnerPooled({ maxConcurrent: 10 }),
    fileSystem = new FileSystemImpl({ workspaceRoot: process.cwd() }),
    progressReporter = new TerminalProgressReporter(),
    progressTracker = new ProgressTracker(),
    log = (message) => console.log(message),
  }: {
    commandRunner?: CommandRunner;
    fileSystem?: FileSystem;
    progressReporter?: ProgressReporter | null;
    progressTracker?: ProgressTracker;
    log?: (message: string) => void;
  } = {}) {
    this._commandRunner = commandRunner;
    this._fileSystem = fileSystem;
    this._progressReporter = progressReporter;
    this._progressTracker = progressTracker;

    this._scanner = new Scanner({
      commandRunner,
      enrichers: this._packs.flatMap((pack) => pack.enrichers),
      fileSystem,
      progressTracker: this._progressTracker,
    });
    /* Scans again once files have changed, without reporting progress twice. */
    this._silentScanner = new Scanner({
      commandRunner,
      enrichers: this._packs.flatMap((pack) => pack.enrichers),
      fileSystem,
      progressTracker: new ProgressTracker(),
    });
    this._baselineRecorder = new BaselineRecorder({
      commandRunner,
      fileSystem,
      log,
    });
    this._doneProjectsTester = new DoneProjectsTester({
      commandRunner,
      fileSystem,
      log,
    });
    this._analyzer = new Analyzer({
      heuristics: this._packs.flatMap((pack) => pack.heuristics),
      progressTracker: this._progressTracker,
    });
  }

  /** Migrates everything that can be migrated deterministically. */
  async run(): Promise<void> {
    await this._migrate();
  }

  /**
   * Migrates everything that can be migrated deterministically, then writes
   * what is left to an agent.
   *
   * It can run many times on the same workspace: this is how to resume.
   */
  async report({
    groups = [],
  }: { groups?: AgentTransformGroup[] } = {}): Promise<Handoff> {
    await this._baselineRecorder.recordIfMissing(
      await this._silentScanner.scanWorkspace(),
    );

    const { rolledBackFiles } = await this._migrate({
      stopOnCommandFailure: true,
    });

    const agentTransforms = this._getAgentTransforms(groups);
    const workspace = await this._silentScanner.scanWorkspace();
    const { tasksByProject } = await new AgentTaskPlanner({
      agentTransforms,
    }).plan(workspace);

    const handoff = await new HandoffWriter({
      agentTransforms,
      fileSystem: this._fileSystem,
    }).write({ groups, rolledBackFiles, tasksByProject, workspace });
    await this._doneProjectsTester.test(handoff);
    return handoff;
  }

  /** Checks that the migration is complete and did not lose any test. */
  async check({ project }: { project?: string } = {}): Promise<CheckResult> {
    const [baseline, options] = await Promise.all([
      this._readHandoffFile<TestBaseline>(handoffPaths.baseline),
      this._readHandoffFile<HandoffOptions>(handoffPaths.options),
    ]);
    const workspace = await this._silentScanner.scanWorkspace();
    const plan = await new AgentTaskPlanner({
      agentTransforms: this._getAgentTransforms(options.groups),
    }).plan(workspace);

    return new Checker({ fileSystem: this._fileSystem }).check({
      baseline,
      plan,
      projectFilter: project,
      workspace,
    });
  }

  /** Removes what only Jest was using, if the migration is complete. */
  async cleanup(): Promise<CleanupResult> {
    const { issues } = await this.check();
    if (issues.length > 0) {
      throw new Error(
        `The migration is not done (${issues.length} issues). Run \`npx @testmex/vitestify --check\` for details.`,
      );
    }

    return new JestCleaner({
      commandRunner: this._commandRunner,
      fileSystem: this._fileSystem,
    }).clean(await this._silentScanner.scanWorkspace());
  }

  private async _migrate({
    stopOnCommandFailure = false,
  }: { stopOnCommandFailure?: boolean } = {}): Promise<TransformerResult> {
    const progressSubscription = this._progressTracker.snapshot$
      .pipe(throttleProgressSnapshot(100))
      .subscribe((snapshot) => this._progressReporter?.notify(snapshot));

    try {
      const workspace = await this._scanner.scanWorkspace();
      await this._analyzer.analyze(workspace);
      return await new Transformer({
        commandRunner: this._commandRunner,
        transforms: this._packs.flatMap((pack) => pack.transforms),
        progressTracker: this._progressTracker,
        stopOnCommandFailure,
      }).transform(workspace);
    } finally {
      progressSubscription.unsubscribe();
    }
  }

  private _getAgentTransforms(
    groups: readonly AgentTransformGroup[],
  ): AgentTransform[] {
    return this._packs
      .flatMap((pack) => pack.agentTransforms)
      .filter(({ group }) => groups.includes(group));
  }

  private async _readHandoffFile<T>(path: RelativePath): Promise<T> {
    const content = await this._fileSystem.maybeReadFile(path);
    if (content === null) {
      throw new Error(
        `${path} not found. Run \`npx @testmex/vitestify --report\` first.`,
      );
    }
    return JSON.parse(content) as T;
  }
}
