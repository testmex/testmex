import { describe, expect, it, vi } from 'vitest';
import { Tree } from '../core/domain/tree';
import { Workspace } from '../core/domain/workspace';
import { relativePath } from '../core/models/relative-path';
import type { Transform, TransformResult } from '../core/models/transform';
import { defineTransform } from '../core/models/transform';
import { ProgressTracker } from '../core/models/progress-tracker';
import { WorkspaceState } from '../core/models/workspace-state';
import type { CommandRunner } from '../core/ports/command-runner';
import { CommandRunnerFake } from '../core/ports/command-runner.fake';
import { FileSystemFake } from '../core/ports/file-system.fake';
import { Transformer } from './transformer';

describe(Transformer, () => {
  it('transformer reports transform name during apply', async () => {
    const { progressTracker, transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'jest-mock',
          apply: async ({ progressStep }) => {
            progressStep.setTransformedFileCount(2);
          },
        }),
        defineTransform({
          name: 'jest-spy-on',
          apply: async ({ progressStep }) => {
            progressStep.setTransformedFileCount(0);
          },
        }),
      ],
    });

    await transform();

    expect(transformingPhase(progressTracker)?.steps).toMatchObject([
      {
        kind: 'transform',
        name: 'jest-mock',
        stepNumber: 1,
        stepCount: 2,
        transformedFileCount: 2,
        status: 'done',
      },
      {
        kind: 'transform',
        name: 'jest-spy-on',
        stepNumber: 2,
        stepCount: 2,
        transformedFileCount: 0,
        status: 'done',
      },
      {
        kind: 'activity',
        message: 'Applying changes',
        status: 'done',
      },
    ]);
  });

  it('transformer reports transform error on progress', async () => {
    const { progressTracker, transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'jest-mock',
          apply: async () => {
            throw new Error('parse failed');
          },
        }),
      ],
    });

    await transform();

    expect(transformingPhase(progressTracker)?.steps[0]).toMatchObject({
      kind: 'transform',
      name: 'jest-mock',
      status: 'failed',
      statusMessage: 'parse failed',
    });
  });

  it('transformer continues to next transform after error', async () => {
    const { progressTracker, transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'jest-mock',
          apply: async () => {
            throw new Error('parse failed');
          },
        }),
        defineTransform({
          name: 'jest-spy-on',
          apply: async ({ progressStep }) => {
            progressStep.setTransformedFileCount(1);
          },
        }),
      ],
    });

    await transform();

    expect.soft(transformingPhase(progressTracker)?.steps[0]).toMatchObject({
      kind: 'transform',
      status: 'failed',
      statusMessage: 'parse failed',
    });
    expect.soft(transformingPhase(progressTracker)?.steps[1]).toMatchObject({
      kind: 'transform',
      name: 'jest-spy-on',
      stepNumber: 2,
      stepCount: 2,
      transformedFileCount: 1,
      status: 'done',
    });
  });

  it('non-verifying transform does not flush before the next transform runs', async () => {
    let contentReadByB: string | null = null;
    const { fileSystem, transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'transform-a',
          apply: async ({ workspace }) => {
            await workspace.tree.write(
              relativePath('a.spec.ts'),
              'expect(1).toBe(1)',
            );
          },
        }),
        defineTransform({
          name: 'transform-b',
          apply: async () => {
            contentReadByB = await fileSystem.maybeReadFile(
              relativePath('a.spec.ts'),
            );
          },
        }),
      ],
    });

    await transform();

    expect(contentReadByB).toBeNull();
  });

  it("non-verifying transform's change is batched with the next checkpoint, not flushed early", async () => {
    let contentAAtVerify: string | null = null;
    const { fileSystem, transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'transform-a',
          apply: async ({ workspace }) => {
            await workspace.tree.write(
              relativePath('a.spec.ts'),
              'expect(1).toBe(1)',
            );
          },
        }),
        defineTransform({
          name: 'transform-b',
          apply: async () => {
            return {
              verify: async () => {
                contentAAtVerify = await fileSystem.maybeReadFile(
                  relativePath('a.spec.ts'),
                );
              },
            };
          },
        }),
      ],
    });

    await transform();

    expect(contentAAtVerify).toBe('expect(1).toBe(1)');
  });

  it('transform with verify rolls back', async () => {
    const { fileSystem, transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'transform-a',
          apply: async ({ workspace }) => {
            await workspace.tree.write(
              relativePath('a.spec.ts'),
              'expect(2).toBe(2)',
            );

            return {
              verify: async () => ({
                rollback: async () => {
                  await workspace.tree.write(
                    relativePath('a.spec.ts'),
                    'expect(1).toBe(1)',
                  );
                },
              }),
            };
          },
        }),
      ],
    });

    fileSystem.configure({
      [relativePath('a.spec.ts')]: 'expect(1).toBe(1)',
    });

    await transform();

    expect(await fileSystem.maybeReadFile(relativePath('a.spec.ts'))).toBe(
      'expect(1).toBe(1)',
    );
  });

  it('does not call verify when transform made no tree changes', async () => {
    const verify = vi.fn<TransformResult['verify']>(async () => undefined);

    const { transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'no-op-with-verify',
          apply: async () => ({ verify }),
        }),
      ],
    });

    await transform();

    expect(verify).not.toHaveBeenCalled();
  });

  it('pipeline continues to the next transform after a rollback', async () => {
    let bApplied = false;
    const { transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'transform-a',
          apply: async () => {
            return {
              verify: async () => ({
                rollback: async () => undefined,
              }),
            };
          },
        }),
        defineTransform({
          name: 'transform-b',
          apply: async () => {
            bApplied = true;
          },
        }),
      ],
    });

    await transform();

    expect(bApplied).toBe(true);
  });

  it('drains queued commands', async () => {
    const commandRunner = new CommandRunnerFake();
    commandRunner.configure([
      { command: ['npm', 'install', 'vitest'], output: '' },
      { command: ['npx', 'nx', 'add', '@nx/vitest'], output: '' },
    ]);
    const { transform, workspace } = setUpTransformer({
      commandRunner,
      transforms: [
        defineTransform({
          name: 'install-deps',
          apply: async ({ workspace }) => {
            workspace.commands.add(['npm', 'install', 'vitest']);
            workspace.commands.add(['npx', 'nx', 'add', '@nx/vitest']);
          },
        }),
      ],
    });

    await transform();

    expect
      .soft(commandRunner.executedCommands())
      .toMatchObject([
        { command: ['npm', 'install', 'vitest'] },
        { command: ['npx', 'nx', 'add', '@nx/vitest'] },
      ]);
    expect.soft(workspace.commands.all()).toEqual([]);
  });

  it('continues after command failure', async () => {
    const commandRunner = new CommandRunnerFake();
    commandRunner.configure([
      {
        command: ['npm', 'install', 'vitest'],
        error: new Error('install failed'),
      },
      { command: ['npx', 'nx', 'add', '@nx/vitest'], output: '' },
    ]);
    const { transform } = setUpTransformer({
      commandRunner,
      transforms: [
        defineTransform({
          name: 'install-deps',
          apply: async ({ workspace }) => {
            workspace.commands.add(['npm', 'install', 'vitest']);
            workspace.commands.add(['npx', 'nx', 'add', '@nx/vitest']);
          },
        }),
      ],
    });

    await transform();

    expect(commandRunner.executedCommands()).toMatchObject([
      { command: ['npm', 'install', 'vitest'] },
      { command: ['npx', 'nx', 'add', '@nx/vitest'] },
    ]);
  });

  it('stops at the first command failure when asked to', async () => {
    const commandRunner = new CommandRunnerFake();
    commandRunner.configure([
      {
        command: ['npm', 'install', 'vitest'],
        error: new Error('install failed'),
      },
    ]);
    const nextTransform = vi.fn<Transform['apply']>();
    const { transform } = setUpTransformer({
      commandRunner,
      stopOnCommandFailure: true,
      transforms: [
        defineTransform({
          name: 'install-deps',
          apply: async ({ workspace }) => {
            workspace.commands.add(['npm', 'install', 'vitest']);
          },
        }),
        defineTransform({ name: 'next', apply: nextTransform }),
      ],
    });

    await expect
      .soft(transform())
      .rejects.toThrow('Make `npm install vitest` work');
    expect.soft(nextTransform).not.toHaveBeenCalled();
  });

  it('fails the verification step and continues when it throws', async () => {
    const nextTransform = vi.fn<Transform['apply']>();
    const { progressTracker, transform } = setUpTransformer({
      transforms: [
        defineTransform({
          name: 'jest-test',
          apply: async ({ workspace }) => {
            await workspace.tree.write(relativePath('a.ts'), '');
            return {
              verify: async () => {
                throw new Error('Vitest report not found');
              },
            };
          },
        }),
        defineTransform({ name: 'next', apply: nextTransform }),
      ],
    });

    await transform();

    expect.soft(nextTransform).toHaveBeenCalledOnce();
    expect
      .soft(
        progressTracker
          .snapshot()
          .phases[0]?.steps.find(
            (step) => step.kind === 'activity' && step.status === 'failed',
          ),
      )
      .toMatchObject({
        message: 'Verifying',
        statusMessage: 'could not verify: Vitest report not found',
      });
  });

  it('reports queued commands as substeps during final flush', async () => {
    const commandRunner = new CommandRunnerFake();
    commandRunner.configure([
      { command: ['npm', 'install', 'vitest'], output: '' },
      { command: ['npx', 'nx', 'add', '@nx/vitest'], output: '' },
    ]);
    const { progressTracker, transform } = setUpTransformer({
      commandRunner,
      transforms: [
        defineTransform({
          name: 'install-deps',
          apply: async ({ workspace }) => {
            workspace.commands.add(['npm', 'install', 'vitest']);
            workspace.commands.add(['npx', 'nx', 'add', '@nx/vitest']);
          },
        }),
      ],
    });

    await transform();

    expect(transformingPhase(progressTracker)?.steps).toMatchObject([
      {
        kind: 'transform',
        name: 'install-deps',
        status: 'done',
      },
      {
        kind: 'activity',
        message: 'Applying changes',
        status: 'done',
      },
      {
        kind: 'activity',
        message: 'npm install vitest',
        status: 'done',
        statusMessage: 'succeeded',
      },
      {
        kind: 'activity',
        message: 'npx nx add @nx/vitest',
        status: 'done',
        statusMessage: 'succeeded',
      },
    ]);
  });

  it('reports command failure as a substep during final flush', async () => {
    const commandRunner = new CommandRunnerFake();
    commandRunner.configure([
      {
        command: ['npm', 'install', 'vitest'],
        error: new Error('install failed'),
      },
    ]);
    const { progressTracker, transform } = setUpTransformer({
      commandRunner,
      transforms: [
        defineTransform({
          name: 'install-deps',
          apply: async ({ workspace }) => {
            workspace.commands.add(['npm', 'install', 'vitest']);
          },
        }),
      ],
    });

    await transform();

    expect(transformingPhase(progressTracker)?.steps).toMatchObject([
      {
        kind: 'transform',
        name: 'install-deps',
        status: 'done',
      },
      {
        kind: 'activity',
        message: 'Applying changes',
        status: 'done',
      },
      {
        kind: 'activity',
        message: 'npm install vitest',
        status: 'failed',
        statusMessage: 'install failed',
      },
    ]);
  });

  it('records transform steps with file counts', async () => {
    const progressTracker = new ProgressTracker();
    const transforms = [
      defineTransform({
        name: 'transform-a',
        apply: async ({ progressStep }) => {
          progressStep.setTransformedFileCount(2);
        },
      }),
      defineTransform({
        name: 'transform-b',
        apply: async ({ progressStep }) => {
          progressStep.setTransformedFileCount(5);
        },
      }),
    ];
    const workspace = new Workspace({
      state: new WorkspaceState(),
      tree: new Tree({ fileSystem: new FileSystemFake() }),
    });
    const transformer = new Transformer({
      commandRunner: new CommandRunnerFake(),
      transforms,
      progressTracker,
    });

    await transformer.transform(workspace);

    const transformingPhase = progressTracker
      .snapshot()
      .phases.find((phase) => phase.kind === 'transforming');
    expect.soft(transformingPhase).toMatchObject({
      kind: 'transforming',
      transformCount: 2,
      status: 'done',
    });
    expect.soft(transformingPhase?.steps).toMatchObject([
      {
        kind: 'transform',
        name: 'transform-a',
        transformedFileCount: 2,
        status: 'done',
      },
      {
        kind: 'transform',
        name: 'transform-b',
        transformedFileCount: 5,
        status: 'done',
      },
      {
        kind: 'activity',
        message: 'Applying changes',
        status: 'done',
      },
    ]);
  });

  it('records activity steps for apply-changes commands', async () => {
    const commandRunner = new CommandRunnerFake();
    commandRunner.configure([
      { command: ['npm', 'install', 'vitest'], output: '' },
      { command: ['npx', 'nx', 'add', '@nx/vitest'], output: '' },
    ]);
    const { progressTracker, transform } = setUpTransformer({
      commandRunner,
      transforms: [
        defineTransform({
          name: 'install-deps',
          apply: async ({ workspace }) => {
            workspace.commands.add(['npm', 'install', 'vitest']);
            workspace.commands.add(['npx', 'nx', 'add', '@nx/vitest']);
          },
        }),
      ],
    });

    await transform();

    expect(
      transformingPhase(progressTracker)?.steps.filter(
        (step) =>
          step.kind === 'activity' && !step.message.startsWith('applied '),
      ),
    ).toMatchObject([
      {
        kind: 'activity',
        message: 'Applying changes',
        status: 'done',
      },
      {
        kind: 'activity',
        message: 'npm install vitest',
        status: 'done',
        statusMessage: 'succeeded',
      },
      {
        kind: 'activity',
        message: 'npx nx add @nx/vitest',
        status: 'done',
        statusMessage: 'succeeded',
      },
    ]);
  });
});

function setUpTransformer({
  commandRunner = new CommandRunnerFake(),
  progressTracker = new ProgressTracker(),
  stopOnCommandFailure,
  transforms,
}: {
  commandRunner?: CommandRunner;
  progressTracker?: ProgressTracker;
  stopOnCommandFailure?: boolean;
  transforms: Transform[];
}) {
  const fileSystem = new FileSystemFake();
  const workspace = new Workspace({
    state: new WorkspaceState(),
    tree: new Tree({ fileSystem }),
  });
  const transformer = new Transformer({
    commandRunner,
    transforms,
    progressTracker,
    stopOnCommandFailure,
  });

  return {
    commandRunner,
    fileSystem,
    progressTracker,
    transform: () => transformer.transform(workspace),
    workspace,
  };
}

function transformingPhase(progressTracker: ProgressTracker) {
  return progressTracker
    .snapshot()
    .phases.find((phase) => phase.kind === 'transforming');
}
