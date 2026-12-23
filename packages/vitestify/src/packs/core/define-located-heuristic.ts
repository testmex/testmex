import type { SgNode } from '@ast-grep/napi';
import { langFromPath, lineOf } from '../../infra/ast/ast-utils';
import { SgEditor, type SgRootNode } from '../../infra/ast/sg-editor';
import type { Finding, FindingType } from '../../core/models/finding';
import { defineHeuristic, type Heuristic } from '../../core/models/heuristic';
import type { FileInfo } from '../../core/domain/workspace';

export interface DefineLocatedHeuristicArgs {
  name: string;
  findingType: FindingType;
  predicate: (args: { file: FileInfo; content: string }) => boolean;
  inspect: (args: { root: SgRootNode }) => LocatedMatch[];
}

export interface LocatedMatch {
  node: SgNode;
  message: string;
}

/**
 * Defines a heuristic that tells where it found something, so that an agent
 * does not have to look for it.
 */
export function defineLocatedHeuristic({
  name,
  findingType,
  predicate,
  inspect,
}: DefineLocatedHeuristicArgs): Heuristic {
  return defineHeuristic({
    name,
    inspect: async (workspace) => {
      const findings: Finding[] = [];

      for (const file of workspace.files) {
        const content = await workspace.tree.maybeReadFile(file.path);
        if (content === null || !predicate({ file, content })) {
          continue;
        }

        const { root } = new SgEditor(content, langFromPath(file.path));
        const messagesByLine = new Map<number, Set<string>>();
        for (const { node, message } of inspect({ root })) {
          const line = lineOf(node);
          messagesByLine.set(
            line,
            (messagesByLine.get(line) ?? new Set()).add(message),
          );
        }

        for (const [line, messages] of [...messagesByLine].sort(
          ([a], [b]) => a - b,
        )) {
          findings.push({
            type: findingType,
            filePath: file.path,
            line,
            message: [...messages].join(', '),
          });
        }
      }

      return { findings };
    },
  });
}
