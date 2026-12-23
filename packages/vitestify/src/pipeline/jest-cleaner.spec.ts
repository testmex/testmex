import { describe, expect, it } from 'vitest';
import { relativePath } from '../core/models/relative-path';
import {
  createTestingWorkspace,
  WorkspaceFileMother,
  WorkspaceMother,
} from '../core/models/workspace.mother';
import { CommandRunnerFake } from '../core/ports/command-runner.fake';
import { FileSystemFake } from '../core/ports/file-system.fake';
import { fileTags } from '../packs/core/identifiers';
import { JestCleaner } from './jest-cleaner';

describe(JestCleaner, () => {
  it('deletes configs, presets, and setup files', async () => {
    const { clean, fileSystem } = setUp();

    const { deletedFiles } = await clean();

    expect
      .soft(deletedFiles)
      .toEqual([
        'apps/my-app/jest.config.ts',
        'apps/my-app/jest.setup.ts',
        'jest.preset.js',
      ]);
    expect
      .soft(
        await fileSystem.maybeReadFile(
          relativePath('apps/my-app/jest.setup.ts'),
        ),
      )
      .toBeNull();
    expect
      .soft(
        await fileSystem.maybeReadFile(
          relativePath('apps/my-app/vitest-jest.setup.ts'),
        ),
      )
      .toBe('');
  });

  it('keeps setup files that are still used', async () => {
    const { clean } = setUp({
      files: { 'apps/my-app/vitest.setup.ts': `import './jest.setup';` },
    });

    expect((await clean()).deletedFiles).toEqual([
      'apps/my-app/jest.config.ts',
      'jest.preset.js',
    ]);
  });

  it('removes dependencies that are not used anymore', async () => {
    const { clean, commandRunner } = setUp();

    expect
      .soft((await clean()).removedDependencies)
      .toEqual(['@testing-library/react', '@types/jest', 'jest', 'jsdom']);
    expect
      .soft(commandRunner.executedCommands().map(({ command }) => command))
      .toEqual([
        [
          'npm',
          'remove',
          '@testing-library/react',
          '@types/jest',
          'jest',
          'jsdom',
        ],
      ]);
  });

  it('keeps dependencies that are still used', async () => {
    const { clean } = setUp({
      files: {
        'apps/my-app/vitest.config.mts': `export default { test: { environment: 'jsdom' } };`,
        'apps/my-app/src/a.spec.tsx': `import { render } from '@testing-library/react';`,
      },
      removed: ['@types/jest', 'jest'],
    });

    expect((await clean()).removedDependencies).toEqual([
      '@types/jest',
      'jest',
    ]);
  });

  it('lists what still mentions Jest', async () => {
    const { clean } = setUp({
      files: {
        'apps/my-app/tsconfig.json': `{\n  "include": ["jest.setup.ts"]\n}`,
        'apps/my-app/vitest.config.mts': `export default { test: { setupFiles: ['./vitest-jest.setup.ts'] } };`,
      },
    });

    const { leftovers } = await clean();

    /* The fake does not remove dependencies from package.json. */
    expect(leftovers.filter(({ path }) => path !== 'package.json')).toEqual([
      {
        path: 'apps/my-app/tsconfig.json',
        line: 2,
        text: '"include": ["jest.setup.ts"]',
      },
    ]);
  });

  it('refuses to clean when tests are still on Jest', async () => {
    const { clean, fileSystem } = setUp({ testFileName: 'src/a.jest.cts' });

    await expect
      .soft(clean())
      .rejects.toThrow('still on Jest:\n  - apps/my-app/src/a.jest.cts');
    expect
      .soft(await fileSystem.maybeReadFile(relativePath('jest.preset.js')))
      .not.toBeNull();
  });
});

function setUp({
  files = {},
  removed = ['@testing-library/react', '@types/jest', 'jest', 'jsdom'],
  testFileName = 'src/b.spec.ts',
}: {
  files?: Record<string, string>;
  removed?: string[];
  testFileName?: string;
} = {}) {
  const commandRunner = new CommandRunnerFake();
  commandRunner.configure([
    { command: ['npm', 'remove', ...removed], output: '' },
  ]);
  const fileSystem = new FileSystemFake();
  fileSystem.configure({
    [relativePath('package.json')]: JSON.stringify({
      dependencies: { react: '*' },
      devDependencies: {
        '@testing-library/react': '*',
        '@types/jest': '*',
        jest: '*',
        jsdom: '*',
        vitest: '*',
      },
    }),
    [relativePath('jest.preset.js')]: '',
    [relativePath('apps/my-app/jest.config.ts')]: '',
    [relativePath('apps/my-app/jest.setup.ts')]: '',
    [relativePath('apps/my-app/vitest-jest.setup.ts')]: '',
    ...files,
  });
  const workspace = createTestingWorkspace(
    WorkspaceMother.withApp('my-app').withFile(
      WorkspaceFileMother.testFile({
        appName: 'my-app',
        content: '',
        fileName: testFileName,
      }).build(),
    ),
  );
  workspace.tag(
    relativePath('apps/my-app/jest.config.ts'),
    fileTags.jestConfig,
  );
  workspace.tag(relativePath('apps/my-app/jest.setup.ts'), fileTags.jestSetup);

  return {
    clean: () =>
      new JestCleaner({ commandRunner, fileSystem }).clean(workspace),
    commandRunner,
    fileSystem,
  };
}
