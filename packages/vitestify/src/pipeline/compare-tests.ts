import type { BaselineTest, StaticTest } from '../core/models/test-baseline';
import { normalizeTestName } from '../core/models/test-report';

export interface TestComparison {
  missing: BaselineTest[];
  unexpected: BaselineTest[];
  matched: Array<{ before: BaselineTest; after: BaselineTest }>;
}

/**
 * Pairs the tests that ran before the migration with those that run after.
 *
 * Runners do not format the names of parameterized tests the same way
 * (e.g. `{"a": 1}` vs. `{ a: 1 }`), so what is left after an exact match is
 * paired using the pattern of the parameterized test it comes from.
 */
export function compareTests({
  after,
  before,
  staticTests,
}: {
  after: readonly BaselineTest[];
  before: readonly BaselineTest[];
  staticTests: readonly StaticTest[];
}): TestComparison {
  const matched: TestComparison['matched'] = [];
  let missing: BaselineTest[] = [];
  let unexpected = after.map((test) => ({
    ...test,
    name: normalizeTestName(test.name),
  }));

  for (const test of before) {
    const name = normalizeTestName(test.name);
    const index = unexpected.findIndex((other) => other.name === name);
    if (index === -1) {
      missing.push({ ...test, name });
    } else {
      matched.push({ before: test, after: unexpected.splice(index, 1)[0] });
    }
  }

  for (const { dynamicNamePattern } of staticTests) {
    if (dynamicNamePattern === null || missing.length === 0) {
      continue;
    }

    const pattern = new RegExp(dynamicNamePattern);
    const missingCandidates = missing.filter(({ name }) => pattern.test(name));
    const unexpectedCandidates = unexpected.filter(({ name }) =>
      pattern.test(name),
    );
    const pairs = missingCandidates
      .slice(0, unexpectedCandidates.length)
      .map((test, index) => ({
        before: test,
        after: unexpectedCandidates[index],
      }));

    matched.push(...pairs);
    missing = missing.filter(
      (test) => !pairs.some(({ before }) => before === test),
    );
    unexpected = unexpected.filter(
      (test) => !pairs.some(({ after }) => after === test),
    );
  }

  return { matched, missing, unexpected };
}

export interface WeakenedTest {
  name: string;
  before: number;
  after: number;
}

/** Finds tests that make fewer assertions, or `act` calls, than before. */
export function findWeakenedTests({
  after,
  before,
  count,
}: {
  after: readonly StaticTest[];
  before: readonly StaticTest[];
  count: 'actCount' | 'assertionCount';
}): WeakenedTest[] {
  const remaining = [...after];

  return before.flatMap(({ [count]: beforeCount = 0, name }) => {
    const index = remaining.findIndex((test) => test.name === name);
    if (index === -1) {
      return [];
    }

    const [match] = remaining.splice(index, 1);
    const afterCount = match[count] ?? 0;
    return afterCount < beforeCount
      ? [{ name, before: beforeCount, after: afterCount }]
      : [];
  });
}
