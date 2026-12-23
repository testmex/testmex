import { describe, expect, it } from 'vitest';
import { fileTags } from '../../core/identifiers';
import { inspectFile } from '../testing';
import { browserModeConfigHeuristic } from './browser-mode-config.heuristic';

describe('browserModeConfigHeuristic', () => {
  it('finds emulated DOM and Testing Library setup files', async () => {
    expect(
      await inspectFile(
        browserModeConfigHeuristic,
        `\
export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['@testing-library/jest-dom/vitest'],
  },
});
`,
        { fileName: 'vitest.config.mts', tags: [fileTags.vitestConfig] },
      ),
    ).toEqual([
      "3: emulated DOM: environment: 'jsdom'",
      '4: @testing-library/jest-dom/vitest',
    ]);
  });

  it('accepts node and browser projects', async () => {
    expect(
      await inspectFile(
        browserModeConfigHeuristic,
        `\
export default defineConfig({
  test: { environment: 'node', browser: { enabled: true } },
});
`,
        { fileName: 'vitest.config.mts', tags: [fileTags.vitestConfig] },
      ),
    ).toEqual([]);
  });
});
