import type { AgentTransformGroup } from './agent-transform';
import type { Project } from './workspace-state';
import type { RelativePath } from './relative-path';
import type { RolledBackFile } from './transform';

/**
 * What vitestify hands over to an agent: what was migrated, what is left,
 * and how to do it.
 */
export interface Handoff {
  version: 1;
  /** Opt-in groups that were requested. `--check` checks the same ones. */
  groups: AgentTransformGroup[];
  projects: HandoffProject[];
}

export interface HandoffProject extends Project {
  /** Vitest command to run from the project, `null` if there is no config. */
  testCommand: readonly string[] | null;
  /** Test files on Vitest. */
  migrated: RelativePath[];
  rolledBack: HandoffRolledBackFile[];
  tasks: AgentTask[];
}

export interface HandoffRolledBackFile
  extends Omit<RolledBackFile, 'attempt' | 'attemptPath'> {
  /** Path of the file containing the migrated content that failed. */
  attempt: RelativePath;
  /** Path that the migrated test must have. */
  target: RelativePath;
  recipe: RelativePath;
}

export interface AgentTask {
  transform: string;
  recipe: RelativePath;
  files: AgentTaskFile[];
}

export interface AgentTaskFile {
  path: RelativePath;
  findings: AgentTaskFinding[];
}

export interface AgentTaskFinding {
  line: number;
  message: string;
}
