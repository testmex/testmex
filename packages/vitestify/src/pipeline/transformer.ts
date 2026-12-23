import type { Workspace } from '../core/domain/workspace';
import type {
  RolledBackFile,
  Transform,
  TransformResult,
  VerifyResult,
} from '../core/models/transform';
import type { ProgressTracker } from '../core/models/progress-tracker';
import type { TransformingPhase } from '../core/models/progress-tracker/transforming-phase';
import type { CommandRunner } from '../core/ports/command-runner';

export interface TransformerResult {
  rolledBackFiles: RolledBackFile[];
}

export class Transformer {
  private readonly _commandRunner: CommandRunner;
  private readonly _progressTracker: ProgressTracker;
  private readonly _transforms: Transform[];

  private readonly _stopOnCommandFailure: boolean;

  private _changesTotalCount = 0;

  constructor({
    commandRunner,
    transforms,
    progressTracker,
    stopOnCommandFailure = false,
  }: {
    commandRunner: CommandRunner;
    transforms: Transform[];
    progressTracker: ProgressTracker;
    /**
     * Run commands as soon as they are added, and throw when one fails (e.g.
     * dependencies that can't be installed) instead of transforming files that
     * can't be verified.
     */
    stopOnCommandFailure?: boolean;
  }) {
    this._commandRunner = commandRunner;
    this._stopOnCommandFailure = stopOnCommandFailure;
    this._progressTracker = progressTracker;
    this._transforms = transforms;
  }

  async transform(workspace: Workspace): Promise<TransformerResult> {
    const rolledBackFiles: RolledBackFile[] = [];
    const phase = this._progressTracker.beginTransforming({
      transformCount: this._transforms.length,
    });

    for (const transform of this._transforms) {
      const result = await this._applyTransform({
        phase,
        transform,
        workspace,
      });

      if (this._stopOnCommandFailure && workspace.commands.all().length > 0) {
        await this._applyChanges({ workspace, phase });
      }

      /* We only verify if the transform asked for it and if the workspace has pending changes. */
      if (result && workspace.tree.isDirty()) {
        await this._applyChanges({ workspace, phase });

        const verifyActivity = phase.createActivityStep('Verifying');
        let verifyResult: void | VerifyResult;
        try {
          verifyResult = await result.verify({ activityStep: verifyActivity });
        } catch (error) {
          /* Not being able to verify is not a reason to skip next transforms. */
          verifyActivity.fail(
            `could not verify: ${error instanceof Error ? error.message : String(error)}`,
          );
          continue;
        }

        if (verifyResult) {
          verifyActivity.fail('failed');
          const rollbackActivity = phase.createActivityStep('Rolling back');
          const rollbackResult = await verifyResult.rollback({
            activityStep: rollbackActivity,
          });
          rolledBackFiles.push(...(rollbackResult?.rolledBackFiles ?? []));
        } else {
          verifyActivity.done('verified');
        }
      }
    }

    await this._applyChanges({ workspace, phase });

    const reviewTimeSaved = this._changesTotalCount * 0.1;
    const savings = this._changesTotalCount * 0.5;
    if (savings > 10) {
      phase
        .createActivityStep('💰 LLM budget saved')
        .done(`~$${savings.toFixed(2)}`);
      phase
        .createActivityStep('⏱️ Review time saved')
        .done(`~${Number(reviewTimeSaved.toFixed(1))} hour(s)`);
    }

    phase.done();

    return { rolledBackFiles };
  }

  private async _applyTransform({
    phase,
    transform,
    workspace,
  }: {
    phase: TransformingPhase;
    transform: Transform;
    workspace: Workspace;
  }): Promise<void | TransformResult> {
    const transformStep = phase.createTransformStep({ name: transform.name });

    try {
      const result = await transform.apply({
        workspace,
        commandRunner: this._commandRunner,
        progressStep: transformStep,
      });
      transformStep.done();
      return result;
    } catch (error) {
      transformStep.fail(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async _applyChanges({
    phase,
    workspace,
  }: {
    phase: TransformingPhase;
    workspace: Workspace;
  }): Promise<void> {
    const applyChangesActivity = phase.createActivityStep('Applying changes');
    const { count } = await workspace.tree.commit();
    this._changesTotalCount += count;
    applyChangesActivity.done(`applied ${count} changes`);

    for (const command of workspace.commands.drain()) {
      const activity = phase.createActivityStep(command.join(' '));

      try {
        await this._commandRunner.run(command);
        activity.done('succeeded');
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        activity.fail(message);
        if (this._stopOnCommandFailure) {
          throw new CommandFailureError({ cause: error, command, message });
        }
      }
    }
  }
}

export class CommandFailureError extends Error {
  constructor({
    cause,
    command,
    message,
  }: {
    cause: unknown;
    command: readonly string[];
    message: string;
  }) {
    super(
      `\
${message}

Migration stopped as tests could not be verified without this command.
Make \`${command.join(' ')}\` work, then run vitestify again: it will resume from here.`,
      { cause },
    );
    this.name = 'CommandFailureError';
  }
}
