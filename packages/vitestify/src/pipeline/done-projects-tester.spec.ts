import { describe, expect, it } from 'vitest';
import type { HandoffProject } from '../core/models/handoff';
import { relativePath } from '../core/models/relative-path';
import { CommandRunnerFake } from '../core/ports/command-runner.fake';
import { FileSystemFake } from '../core/ports/file-system.fake';
import { DoneProjectsTester } from './done-projects-tester';

const TEST_COMMAND = ['npx', 'vitest', 'run'];
const REPORT_PATH = relativePath('.vitestify/test-reports/libs__done.json');

describe(DoneProjectsTester, () => {
  it('only runs the tests of projects that do not need an agent', async () => {
    const { commandRunner, fileSystem, tester } = setUp({ output: '' });

    await tester.test({
      version: 1,
      groups: [],
      projects: [
        createProject('libs/done'),
        createProject('libs/empty', { migrated: [] }),
        createProject('libs/todo', {
          tasks: [
            {
              transform: 'browser-mode-config',
              recipe: relativePath('recipe.md'),
              files: [],
            },
          ],
        }),
      ],
    });

    expect
      .soft(commandRunner.executedCommands())
      .toEqual([{ command: TEST_COMMAND, options: { cwd: 'libs/done' } }]);
    expect.soft(await fileSystem.maybeReadFile(REPORT_PATH)).toBe('{}');
  });

  it('drops the report when the run fails as it does not tell about unhandled errors', async () => {
    const { fileSystem, messages, tester } = setUp({
      error: new Error('Unhandled'),
    });

    await tester.test({
      version: 1,
      groups: [],
      projects: [createProject('libs/done')],
    });

    expect.soft(await fileSystem.maybeReadFile(REPORT_PATH)).toBeNull();
    expect
      .soft(messages)
      .toEqual(['⚠️ Vitest fails in libs/done: npx vitest run']);
  });
});

function setUp(result: { output: string } | { error: Error }) {
  const commandRunner = new CommandRunnerFake();
  const fileSystem = new FileSystemFake();
  const messages: string[] = [];
  commandRunner.configure([
    { command: TEST_COMMAND, cwd: relativePath('libs/done'), ...result },
  ]);
  /* This is what the test command writes. */
  fileSystem.configure({ [REPORT_PATH]: '{}' });

  return {
    commandRunner,
    fileSystem,
    messages,
    tester: new DoneProjectsTester({
      commandRunner,
      fileSystem,
      log: (message) => messages.push(message),
    }),
  };
}

function createProject(
  path: string,
  overrides: Partial<HandoffProject> = {},
): HandoffProject {
  return {
    path: relativePath(path),
    testCommand: TEST_COMMAND,
    migrated: [relativePath(`${path}/a.spec.ts`)],
    rolledBack: [],
    tasks: [],
    ...overrides,
  };
}
