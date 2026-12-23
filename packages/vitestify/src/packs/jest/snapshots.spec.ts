import { describe, expect, it } from 'vitest';
import { findTestTitles } from '../../infra/ast/static-tests';
import { findDuplicateSnapshots, renameSnapshots } from './snapshots';

describe(renameSnapshots, () => {
  it('separates suites, tests, and hints like Vitest', () => {
    expect(
      rename({
        keys: ['cart when empty is free 1', 'cart when empty is free: total 2'],
        test: `describe('cart', () => { describe('when empty', () => { it('is free', () => {}); }); });`,
      }),
    ).toEqual([
      'cart > when empty > is free 1',
      'cart > when empty > is free > total 2',
    ]);
  });

  it('prefers a test without a hint', () => {
    expect(
      rename({
        keys: ['cart: total 1'],
        test: `it('cart', () => {}); it('cart: total', () => {});`,
      }),
    ).toEqual(['cart: total 1']);
  });

  it('renames parameterized tests', () => {
    expect(
      rename({
        keys: ['math adds 1 to 2 1'],
        test: `describe('math', () => { it.each([[1, 2]])('adds %i to %i', () => {}); });`,
      }),
    ).toEqual(['math > adds 1 to 2 1']);
  });

  it('keeps names that are ambiguous', () => {
    expect(
      rename({
        keys: ['Cart adds 1 1'],
        test: `describe(Cart, () => { it.each([1])('adds %i', () => {}); });`,
      }),
    ).toEqual(['Cart adds 1 1']);
  });

  it('keeps special characters escaped', () => {
    expect(
      rename({
        keys: ['cart shows \\`$&\\` 1'],
        test: `describe('cart', () => { it('shows \`$&\`', () => {}); });`,
      }),
    ).toEqual(['cart > shows \\`$&\\` 1']);
  });

  it('does not touch snapshots written by Vitest', () => {
    const content = `// Vitest Snapshot v1, https://vitest.dev/guide/snapshot.html

exports[\`cart is free 1\`] = \`0\`;
`;

    expect(
      renameSnapshots({
        content,
        tests: findTitles(
          `describe('cart', () => { it('is free', () => {}); });`,
        ),
      }),
    ).toBe(content);
  });
});

describe(findDuplicateSnapshots, () => {
  it('finds snapshots that were written again', () => {
    expect(
      findDuplicateSnapshots(`\
exports[\`cart is free 1\`] = \`0\`;

exports[\`cart > is free 1\`] = \`0\`;

exports[\`cart sums: total 1\`] = \`
{
  "a": 1,
}
\`;

exports[\`cart > sums > total 1\`] = \`
{
  "a": 2,
}
\`;

exports[\`other 1\`] = \`0\`;
`),
    ).toEqual([
      { jestKey: 'cart is free 1', hasSameValue: true },
      { jestKey: 'cart sums: total 1', hasSameValue: false },
    ]);
  });
});

function rename({ keys, test }: { keys: string[]; test: string }) {
  const content = renameSnapshots({
    content: [
      '// Jest Snapshot v1, https://jestjs.io/docs/snapshot-testing',
      ...keys.map((key) => `exports[\`${key}\`] = \`0\`;`),
    ].join('\n\n'),
    tests: findTitles(test),
  });
  return [...content.matchAll(/^exports\[`(.*)`\] = /gm)].map(([, key]) => key);
}

function findTitles(content: string) {
  return findTestTitles({ content, path: 'a.spec.ts' });
}
