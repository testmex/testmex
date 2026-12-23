import { describe, expect, it } from 'vitest';
import { relativePath } from '../core/models/relative-path';
import { formatCheckResult } from './format-check-result';

describe(formatCheckResult, () => {
  it('explains each type once, and mentions each file once', () => {
    expect(
      formatCheckResult({
        warnings: [],
        issues: [
          {
            type: 'weakened-test',
            path: relativePath('src/a.spec.ts'),
            message: '"cooks": 2 → 1',
          },
          {
            type: 'still-on-jest',
            path: relativePath('src/b.jest.cts'),
            message: '',
          },
          {
            type: 'weakened-test',
            path: relativePath('src/a.spec.ts'),
            message: '"serves": 3 → 1',
          },
          {
            type: 'weakened-test',
            path: relativePath('src/c.spec.ts'),
            message: '"eats": 1 → 0',
          },
        ],
        testCount: { before: 4, after: 3 },
      }),
    ).toBe(`\
❌ weakened-test: these tests have fewer assertions than on Jest
  src/a.spec.ts
    "cooks": 2 → 1
    "serves": 3 → 1
  src/c.spec.ts: "eats": 1 → 0
❌ still-on-jest: migrate these files, or delete them if they are replaced
  src/b.jest.cts
Not done: 4 issues. Tests: 4 before, 3 after.`);
  });

  it('is done when there are only warnings', () => {
    expect(
      formatCheckResult({
        warnings: [
          {
            type: 'renamed-test',
            path: relativePath('src/a.spec.ts'),
            message: '"a" → "b"',
          },
        ],
        issues: [],
        testCount: { before: 1, after: 1 },
      }),
    ).toBe(`\
⚠️ renamed-test: these titles changed
  src/a.spec.ts: "a" → "b"
✅ Done. Tests: 1 before, 1 after.`);
  });
});
