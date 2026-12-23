import { describe, expect, it } from 'vitest';
import {
  createTestingWorkspace,
  WorkspaceFileMother,
  WorkspaceMother,
} from '../core/models/workspace.mother';
import browserModePack from '../packs/browser-mode';
import { AgentTaskPlanner } from './agent-task-planner';

describe(AgentTaskPlanner, () => {
  it('groups findings by project and transform', async () => {
    const { tasksByProject } = await plan(`\
import { fireEvent, render, screen } from '@testing-library/react';
it('clicks', () => {
  fireEvent.click(screen.getByRole('button'));
});
`);

    expect(Object.fromEntries(tasksByProject)).toEqual({
      'apps/my-app': [
        {
          transform: 'browser-mode-render',
          recipe: '.vitestify/recipes/browser-mode-render.md',
          files: [
            {
              path: 'apps/my-app/src/recipe.spec.tsx',
              findings: [
                { line: 1, message: 'import from @testing-library/react' },
              ],
            },
          ],
        },
        {
          transform: 'browser-mode-actions',
          recipe: '.vitestify/recipes/browser-mode-actions.md',
          files: [
            {
              path: 'apps/my-app/src/recipe.spec.tsx',
              findings: [{ line: 3, message: 'fireEvent.click' }],
            },
          ],
        },
      ],
    });
  });

  it('ignores findings that have a reason to be ignored', async () => {
    const { ignoredFindings, tasksByProject } = await plan(`\
import { page } from 'vitest/browser';
// vitestify-ignore browser-mode-actions: scroll is not a user action
page.elementLocator(el).element().dispatchEvent(new Event('scroll'));
`);

    expect.soft([...tasksByProject]).toEqual([]);
    expect.soft(ignoredFindings).toEqual([
      {
        path: 'apps/my-app/src/recipe.spec.tsx',
        line: 3,
        transform: 'browser-mode-actions',
        reason: 'scroll is not a user action',
      },
    ]);
  });

  it('requires a reason, and the right transform, to ignore a finding', async () => {
    const { ignoredFindings } = await plan(`\
import { page } from 'vitest/browser';
// vitestify-ignore browser-mode-actions:
el.dispatchEvent(new Event('scroll'));
// vitestify-ignore browser-mode-render: wrong transform
el.dispatchEvent(new Event('scroll'));
`);

    expect(ignoredFindings).toEqual([]);
  });
});

function plan(content: string) {
  return new AgentTaskPlanner({
    agentTransforms: browserModePack.agentTransforms,
  }).plan(
    createTestingWorkspace(
      WorkspaceMother.withApp('my-app').withFile(
        WorkspaceFileMother.testFile({
          appName: 'my-app',
          content,
          fileName: 'src/recipe.spec.tsx',
        }).build(),
      ),
    ),
  );
}
