import { describe, expect, it } from 'vitest';
import { inspectFile } from '../testing';
import { browserModeRenderHeuristic } from './browser-mode-render.heuristic';

describe('browserModeRenderHeuristic', () => {
  it('finds Testing Library renderers', async () => {
    expect(
      await inspectFile(
        browserModeRenderHeuristic,
        `\
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';
import { within } from '@testing-library/dom';
`,
      ),
    ).toEqual([
      '1: import from @testing-library/react',
      '4: import from @testing-library/dom',
    ]);
  });

  it('accepts browser renderers', async () => {
    expect(
      await inspectFile(
        browserModeRenderHeuristic,
        `import { render } from 'vitest-browser-react';`,
      ),
    ).toEqual([]);
  });
});
