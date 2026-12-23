import { findFileProject } from '../core/domain/find-file-project';
import { handoffPaths } from '../core/domain/handoff-paths';
import type { ReadonlyWorkspace } from '../core/domain/workspace';
import type { AgentTransform } from '../core/models/agent-transform';
import type { AgentTask, AgentTaskFinding } from '../core/models/handoff';
import type { RelativePath } from '../core/models/relative-path';

export interface AgentPlan {
  tasksByProject: ReadonlyMap<RelativePath, AgentTask[]>;
  ignoredFindings: IgnoredFinding[];
}

/** A finding that the agent dismissed with a `vitestify-ignore` comment. */
export interface IgnoredFinding {
  path: RelativePath;
  line: number;
  transform: string;
  reason: string;
}

/**
 * Finds where agent transforms apply, and groups findings into one task per
 * project and transform.
 */
export class AgentTaskPlanner {
  private readonly _agentTransforms: AgentTransform[];

  constructor(args: { agentTransforms: AgentTransform[] }) {
    this._agentTransforms = args.agentTransforms;
  }

  async plan(workspace: ReadonlyWorkspace): Promise<AgentPlan> {
    const tasksByProject = new Map<RelativePath, AgentTask[]>();
    const ignoredFindings: IgnoredFinding[] = [];
    const projectPaths = new Map(
      workspace.files.map((file) => [file.path, findFileProject(file).path]),
    );

    for (const { heuristic, name, recipe } of this._agentTransforms) {
      const { findings } = await heuristic.inspect(workspace);

      for (const { filePath, line = 1, message = '' } of findings) {
        const ignoreReason = _findIgnoreReason({
          content: (await workspace.tree.maybeReadFile(filePath)) ?? '',
          line,
          transform: name,
        });
        if (ignoreReason !== null) {
          ignoredFindings.push({
            path: filePath,
            line,
            transform: name,
            reason: ignoreReason,
          });
          continue;
        }

        const projectPath = projectPaths.get(filePath);
        if (projectPath === undefined) {
          continue;
        }

        const task = _getOrPush(
          _getOrSet(tasksByProject, projectPath, () => []),
          (task) => task.transform === name,
          () => ({
            transform: name,
            recipe: handoffPaths.recipe(recipe.fileName),
            files: [],
          }),
        );
        _getOrPush(
          task.files,
          ({ path }) => path === filePath,
          () => ({ path: filePath, findings: [] }),
        ).findings.push({ line, message });
      }
    }

    return { tasksByProject, ignoredFindings };
  }
}

/** @example `13 (fireEvent.change), 15 (fireEvent.blur)` */
export function formatFindings(findings: readonly AgentTaskFinding[]): string {
  return findings.map(({ line, message }) => `${line} (${message})`).join(', ');
}

/**
 * Looks for a comment on the line of the finding or on the line above.
 * The reason is mandatory, so that a human can review it.
 *
 * @example
 * `// vitestify-ignore browser-mode-actions: scroll has no locator equivalent`
 */
function _findIgnoreReason({
  content,
  line,
  transform,
}: {
  content: string;
  line: number;
  transform: string;
}): string | null {
  const lines = content.split('\n').slice(Math.max(0, line - 2), line);
  const pattern = new RegExp(`vitestify-ignore ${transform}:\\s*(\\S.*)`);

  for (const text of lines) {
    const reason = pattern
      .exec(text)?.[1]
      .replace(/\*\/\s*\}?\s*$/, '')
      .trim();
    if (reason) {
      return reason;
    }
  }

  return null;
}

function _getOrSet<K, V>(map: Map<K, V>, key: K, create: () => V): V {
  const value = map.get(key) ?? create();
  map.set(key, value);
  return value;
}

function _getOrPush<T>(
  items: T[],
  predicate: (item: T) => boolean,
  create: () => T,
): T {
  let item = items.find(predicate);
  if (item === undefined) {
    item = create();
    items.push(item);
  }
  return item;
}
