import type { RelativePath } from './relative-path';

export interface CheckResult {
  /** Any issue means that the migration is not done. */
  issues: CheckIssue[];
  /** What the check could not verify, or what a human should review. */
  warnings: CheckIssue[];
  testCount: { before: number; after: number };
}

export interface CheckIssue {
  type: CheckIssueType;
  path: RelativePath;
  message: string;
}

export type CheckIssueType =
  | 'duplicate-snapshot'
  | 'failing-test'
  | 'ignored-finding'
  | 'lost-act'
  | 'missing-file'
  | 'missing-report'
  | 'missing-test'
  | 'not-comparable'
  | 'remaining-task'
  | 'renamed-test'
  | 'skipped-test'
  | 'stale-report'
  | 'still-on-jest'
  | 'unexpected-test'
  | 'weakened-test';
