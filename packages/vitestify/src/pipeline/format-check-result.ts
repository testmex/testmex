import type { CheckIssue, CheckResult } from '../core/models/check-result';

export function formatCheckResult({
  issues,
  testCount,
  warnings,
}: CheckResult): string {
  return [
    ...(warnings.length > 0
      ? [`⚠️ ${warnings.length} to review`, _formatIssues(warnings), '']
      : []),
    ...(issues.length > 0
      ? [`❌ ${issues.length} issues`, _formatIssues(issues), '']
      : []),
    `Tests: ${testCount.before} before, ${testCount.after} after`,
    issues.length > 0
      ? 'The migration is not done.'
      : '✅ The migration is done.',
  ].join('\n');
}

function _formatIssues(issues: CheckIssue[]): string {
  const paths = [...new Set(issues.map(({ path }) => path))];

  return paths
    .map((path) =>
      [
        `  ${path}`,
        ...issues
          .filter((issue) => issue.path === path)
          .map(({ message, type }) => `    ${type}: ${message}`),
      ].join('\n'),
    )
    .join('\n');
}
