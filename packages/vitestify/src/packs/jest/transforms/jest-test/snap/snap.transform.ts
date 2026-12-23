import {
  defineTransform,
  type TransformOptions,
} from '../../../../../core/models/transform';
import type { RelativePath } from '../../../../../core/models/relative-path';
import { yieldToEventLoop } from '../../../../../core/utils/yield-to-event-loop';
import { findTestTitles } from '../../../../../infra/ast/static-tests';
import { fileTags } from '../../../../core/identifiers';
import { renameJestToSpecFile, renameSpecToJestFile } from '../../../jest-core';
import { getSnapshotTestPath, renameSnapshots } from '../../../snapshots';

export const snapTransform = defineTransform({
  name: 'snap',
  apply: async ({ progressStep, workspace }) => {
    let transformedCount = 0;
    progressStep.setTransformedFileCount(0);

    for (const { path, tags } of workspace.files) {
      const testPath = getSnapshotTestPath(path);
      if (
        !tags.includes(fileTags.snapshot) ||
        /* This is the snapshot of a rolled back test, which is still on Jest. */
        renameJestToSpecFile(testPath) !== null
      ) {
        continue;
      }

      const content = await workspace.tree.maybeReadFile(path);
      if (content !== null) {
        const updatedContent = renameSnapshots({
          content: content
            .replaceAll('Array [', '[')
            .replaceAll('Object {', '{'),
          tests: await _findTests({ testPath, workspace }),
        });

        if (updatedContent !== content) {
          await workspace.tree.write(path, updatedContent);
          transformedCount++;
        }
      }

      await yieldToEventLoop();
    }

    progressStep.setTransformedFileCount(transformedCount);
  },
});

async function _findTests({
  testPath,
  workspace,
}: Pick<TransformOptions, 'workspace'> & { testPath: RelativePath }) {
  for (const path of [testPath, renameSpecToJestFile(testPath)]) {
    const content =
      path === null ? null : await workspace.tree.maybeReadFile(path);
    if (path !== null && content !== null) {
      return findTestTitles({ content, path });
    }
  }
  return [];
}
