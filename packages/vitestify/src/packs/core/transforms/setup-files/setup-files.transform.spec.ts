import { describe, expect, it } from 'vitest';
import { relativePath } from '../../../../core/models/relative-path';
import {
  createTestingWorkspace,
  WorkspaceFileMother,
  WorkspaceMother,
} from '../../../../core/models/workspace.mother';
import { runTransform } from '../../../../testing/run-transform';
import { findingTypes as jestFindingTypes } from '../../../jest/identifiers';
import { fileTags } from '../../identifiers';
import { setupFilesTransform } from './setup-files.transform';

describe('setup-files', () => {
  it('clones jest setup file with vitest- prefix', async () => {
    const appName = 'my-app';
    const setupContent = `import '@testing-library/jest-dom';`;

    const workspace = createTestingWorkspace(
      WorkspaceMother.withApp(appName).withFile(
        WorkspaceFileMother.file({
          appName,
          content: setupContent,
          fileName: 'test.setup.ts',
          tags: [fileTags.jestSetup],
        }).build(),
      ),
    );

    await runTransform({
      workspace,
      transforms: [setupFilesTransform],
    });

    expect(workspace.files).toContainEqual({
      path: 'apps/my-app/vitest-test.setup.ts',
      projects: [
        {
          name: 'my-app',
          path: 'apps/my-app',
        },
      ],
      tags: ['code'],
      findings: [],
    });
  });

  it('removes jest-preset-angular imports and their usages', async () => {
    const appName = 'my-app';
    const setupContent = `import { setupZonelessTestEnv } from 'jest-preset-angular/setup-env/zoneless';
import { TextEncoder } from 'node:util';

setupZonelessTestEnv({
  errorOnUnknownElements: true,
  errorOnUnknownProperties: true
});
`;

    const workspace = createTestingWorkspace(
      WorkspaceMother.withApp(appName).withFile(
        WorkspaceFileMother.file({
          appName,
          content: setupContent,
          fileName: 'test.setup.ts',
          tags: [fileTags.jestSetup],
        }).build(),
      ),
    );

    await runTransform({
      workspace,
      transforms: [setupFilesTransform],
    });

    const content = await workspace.tree.maybeReadFile(
      relativePath(`apps/my-app/vitest-test.setup.ts`),
    );

    expect(content?.trim()).toBe(`import { TextEncoder } from 'node:util';`);
  });

  /* It requires a global `expect`. The Vitest config loads
   * `@testing-library/jest-dom/vitest` instead. */
  it('removes @testing-library/jest-dom from the clone', async () => {
    const workspace = createTestingWorkspace(
      WorkspaceMother.withApp('my-app').withFile(
        WorkspaceFileMother.file({
          appName: 'my-app',
          content: `import '@testing-library/jest-dom';
import './polyfills';
`,
          fileName: 'test.setup.ts',
          tags: [fileTags.jestSetup],
        }).build(),
      ),
    );

    await runTransform({ workspace, transforms: [setupFilesTransform] });

    const content = await workspace.tree.maybeReadFile(
      relativePath('apps/my-app/vitest-test.setup.ts'),
    );
    expect(content?.trim()).toBe(`import './polyfills';`);
  });

  it('gives the findings of the setup file to its clone', async () => {
    const workspace = createTestingWorkspace(
      WorkspaceMother.withApp('my-app').withFile(
        WorkspaceFileMother.file({
          appName: 'my-app',
          content: `expect.extend({});`,
          fileName: 'test.setup.ts',
          tags: [fileTags.jestSetup],
        }).build(),
      ),
    );
    workspace.addFindings(relativePath('apps/my-app/test.setup.ts'), [
      jestFindingTypes.vitestImportsNeeded,
    ]);

    await runTransform({ workspace, transforms: [setupFilesTransform] });

    expect(workspace.files).toContainEqual(
      expect.objectContaining({
        path: 'apps/my-app/vitest-test.setup.ts',
        findings: [jestFindingTypes.vitestImportsNeeded],
      }),
    );
  });

  it('does not overwrite existing vitest- prefixed clone', async () => {
    const appName = 'my-app';

    const workspace = createTestingWorkspace(
      WorkspaceMother.withApp(appName)
        .withFile(
          WorkspaceFileMother.file({
            appName,
            content: `import '@testing-library/jest-dom';`,
            fileName: 'test.setup.ts',
            tags: [fileTags.jestSetup],
          }).build(),
        )
        .withFile(
          WorkspaceFileMother.file({
            appName,
            content: `console.log('initial config')`,
            fileName: 'vitest-test.setup.ts',
          }).build(),
        ),
    );

    await runTransform({
      workspace,
      transforms: [setupFilesTransform],
    });

    expect(
      await workspace.tree.maybeReadFile(
        relativePath(`apps/my-app/vitest-test.setup.ts`),
      ),
    ).toBe(`console.log('initial config')`);
  });
});
