import { describe, expect, it } from 'vitest';
import { inspectFile } from '../testing';
import { browserModeMocksHeuristic } from './browser-mode-mocks.heuristic';

describe('browserModeMocksHeuristic', () => {
  it('finds spies on module namespaces only', async () => {
    expect(
      await inspectFile(
        browserModeMocksHeuristic,
        `\
import { render } from '@testing-library/react';
import * as api from './api';
vi.spyOn(api, 'cook');
vi.spyOn(repository, 'cook');
vi.spyOn(Storage.prototype, 'setItem');
`,
      ),
    ).toEqual(['3: spyOn a module namespace, which is sealed in a browser']);
  });
});
