import type {
  CheckIssue,
  CheckIssueType,
  CheckResult,
} from '../core/models/check-result';

/** Said once per type, so that messages only tell what is specific to them. */
const DESCRIPTIONS: Record<CheckIssueType, string> = {
  'duplicate-snapshot':
    'Vitest wrote these again instead of comparing them. Check values that differ, then delete the ones from Jest',
  'failing-test': 'these tests fail',
  'ignored-finding': 'kept on purpose, for the user to review',
  'lost-act':
    'make sure that no assertion passes just because the update is not rendered yet',
  'missing-file': 'these files are gone with their tests',
  'missing-report': 'run the test command of these projects',
  'missing-test': 'these tests are gone',
  'not-comparable': 'Jest did not run these files before the migration',
  'remaining-task': 'apply the recipe to these lines',
  'renamed-test': 'these titles changed',
  'skipped-test': 'these tests were not skipped on Jest',
  'stale-report': 'run the test command of these projects again',
  'still-on-jest': 'migrate these files, or delete them if they are replaced',
  'unexpected-test': 'these tests were not there on Jest',
  'weakened-test': 'these tests have fewer assertions than on Jest',
};

export function formatCheckResult({
  issues,
  testCount,
  warnings,
}: CheckResult): string {
  return [
    ..._formatIssues('⚠️', warnings),
    ..._formatIssues('❌', issues),
    `${issues.length > 0 ? `Not done: ${issues.length} issues` : '✅ Done'}. Tests: ${testCount.before} before, ${testCount.after} after.`,
  ].join('\n');
}

function _formatIssues(icon: string, issues: CheckIssue[]): string[] {
  return [..._groupBy(issues, ({ type }) => type)].flatMap(
    ([type, issuesOfType]) => [
      `${icon} ${type}: ${DESCRIPTIONS[type]}`,
      ...[..._groupBy(issuesOfType, ({ path }) => path)].flatMap(
        ([path, issuesOfPath]) => {
          const messages = issuesOfPath
            .map(({ message }) => message)
            .filter((message) => message !== '');
          return messages.length > 1
            ? [`  ${path}`, ...messages.map((message) => `    ${message}`)]
            : [`  ${[path, ...messages].join(': ')}`];
        },
      ),
    ],
  );
}

function _groupBy<T, K>(items: T[], getKey: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = getKey(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}
