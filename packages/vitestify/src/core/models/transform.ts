import type { RelativePath } from './relative-path';
import type { WritableWorkspace } from '../domain/workspace';
import type { CommandRunner } from '../ports/command-runner';
import type { ActivityStep } from './progress-tracker/activity-step';
import type { TransformStep } from './progress-tracker/transform-step';

export interface TransformOptions {
  commandRunner: CommandRunner;
  workspace: WritableWorkspace;
  progressStep: TransformStep;
}

export interface Transform {
  name: string;
  apply(options: TransformOptions): Promise<void | TransformResult>;
}

export interface TransformResult {
  verify(options: VerifyOptions): Promise<void | VerifyResult>;
}

export interface VerifyResult {
  rollback(options: RollbackOptions): Promise<void | RollbackResult>;
}

export interface RollbackResult {
  rolledBackFiles: RolledBackFile[];
}

export interface RolledBackFile {
  /** Where the original content was restored. */
  path: RelativePath;
  /** Where the migrated content was before the rollback. */
  attemptPath: RelativePath;
  /** The migrated content that failed the verification. */
  attempt: string;
  failures: TestFailure[];
}

export interface TestFailure {
  /** Full test name or `null` when the whole file failed (e.g. import error). */
  test: string | null;
  message: string;
}

export interface VerifyOptions {
  activityStep: ActivityStep;
}

export interface RollbackOptions {
  activityStep: ActivityStep;
}

export function defineTransform(args: Transform): Transform {
  return args;
}
