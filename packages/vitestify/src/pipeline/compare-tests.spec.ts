import { describe, expect, it } from 'vitest';
import type { BaselineTest, StaticTest } from '../core/models/test-baseline';
import { compareTests, findWeakenedTests } from './compare-tests';

describe(compareTests, () => {
  it('matches tests by name whatever the order and the whitespaces', () => {
    const { matched, missing, unexpected } = compareTests({
      before: [createTest('a'), createTest('b  c')],
      after: [createTest('b c'), createTest('a')],
      staticTests: [],
    });

    expect.soft(matched).toHaveLength(2);
    expect.soft(missing).toEqual([]);
    expect.soft(unexpected).toEqual([]);
  });

  it('finds missing and unexpected tests', () => {
    const { missing, unexpected } = compareTests({
      before: [createTest('a'), createTest('b')],
      after: [createTest('a'), createTest('c')],
      staticTests: [createStaticTest({ name: 'b' })],
    });

    expect.soft(missing).toEqual([createTest('b')]);
    expect.soft(unexpected).toEqual([createTest('c')]);
  });

  it('counts tests that have the same name', () => {
    const { missing } = compareTests({
      before: [createTest('a'), createTest('a')],
      after: [createTest('a')],
      staticTests: [],
    });

    expect(missing).toEqual([createTest('a')]);
  });

  it('matches parameterized tests that runners do not format the same way', () => {
    const { matched, missing, unexpected } = compareTests({
      before: [createTest('adds {"a": 1}'), createTest('adds {"a": 2}')],
      after: [createTest('adds { a: 1 }'), createTest('adds { a: 2 }')],
      staticTests: [
        createStaticTest({ name: 'adds %p', dynamicNamePattern: '^adds .*$' }),
      ],
    });

    expect.soft(matched).toHaveLength(2);
    expect.soft(missing).toEqual([]);
    expect.soft(unexpected).toEqual([]);
  });

  it('finds missing cases of parameterized tests', () => {
    const { matched, missing } = compareTests({
      before: [createTest('adds {"a": 1}'), createTest('adds {"a": 2}')],
      after: [createTest('adds { a: 1 }')],
      staticTests: [
        createStaticTest({ name: 'adds %p', dynamicNamePattern: '^adds .*$' }),
      ],
    });

    expect.soft(matched).toHaveLength(1);
    expect.soft(missing).toEqual([createTest('adds {"a": 2}')]);
  });
});

describe(findWeakenedTests, () => {
  it('finds tests with fewer assertions', () => {
    expect(
      findWeakenedTests({
        count: 'assertionCount',
        before: [
          createStaticTest({ name: 'a', assertionCount: 2 }),
          createStaticTest({ name: 'b', assertionCount: 1 }),
        ],
        after: [
          createStaticTest({ name: 'a', assertionCount: 1 }),
          createStaticTest({ name: 'b', assertionCount: 3 }),
        ],
      }),
    ).toEqual([{ name: 'a', before: 2, after: 1 }]);
  });

  it('finds tests with fewer `act` calls', () => {
    expect(
      findWeakenedTests({
        count: 'actCount',
        before: [
          createStaticTest({ name: 'a', actCount: 2 }),
          createStaticTest({ name: 'from an old baseline' }),
        ],
        after: [
          createStaticTest({ name: 'a', actCount: 0 }),
          createStaticTest({ name: 'from an old baseline', actCount: 0 }),
        ],
      }),
    ).toEqual([{ name: 'a', before: 2, after: 0 }]);
  });

  it('ignores missing tests as they are reported separately', () => {
    expect(
      findWeakenedTests({
        count: 'assertionCount',
        before: [createStaticTest({ name: 'a', assertionCount: 2 })],
        after: [],
      }),
    ).toEqual([]);
  });
});

function createTest(name: string): BaselineTest {
  return { name, status: 'passed' };
}

function createStaticTest(overrides: Partial<StaticTest>): StaticTest {
  return {
    name: 'a',
    dynamicNamePattern: null,
    assertionCount: 1,
    ...overrides,
  };
}
