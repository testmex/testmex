import type { FileTag } from '../../core/domain/workspace';
import type { Heuristic } from '../../core/models/heuristic';
import {
  createTestingWorkspace,
  WorkspaceFileMother,
  WorkspaceMother,
} from '../../core/models/workspace.mother';
import { fileTags } from '../core/identifiers';

/** Returns findings formatted as `line: message`. */
export async function inspectFile(
  heuristic: Heuristic,
  content: string,
  {
    fileName = 'src/recipe.spec.tsx',
    tags = [fileTags.test],
  }: { fileName?: string; tags?: FileTag[] } = {},
): Promise<string[]> {
  const { findings } = await heuristic.inspect(
    createTestingWorkspace(
      WorkspaceMother.withApp('my-app').withFile(
        WorkspaceFileMother.file({
          appName: 'my-app',
          content,
          fileName,
          tags,
        }).build(),
      ),
    ),
  );
  return findings.map(({ line, message }) => `${line}: ${message}`);
}
