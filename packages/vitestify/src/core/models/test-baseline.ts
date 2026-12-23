import { relativePath, type RelativePath } from './relative-path';

/**
 * What the tests looked like before the migration.
 * This is what migrated tests are compared to.
 */
export interface TestBaseline {
  version: 1;
  files: BaselineFile[];
}

export interface BaselineFile {
  id: TestFileId;
  path: RelativePath;
  /**
   * The tests that Jest ran, or `null` when Jest could not run the file.
   * This comes from the runner because a static count is wrong for `it.each`
   * and generated tests.
   */
  tests: BaselineTest[] | null;
  staticTests: StaticTest[];
}

export interface BaselineTest {
  name: string;
  status: TestStatus;
}

export type TestStatus = 'passed' | 'failed' | 'skipped';

/** A test declaration found in the source code. */
export interface StaticTest {
  /** Suite titles and test title as they are written in the source code. */
  name: string;
  /**
   * Regular expression matching the names that the runner can give to this test
   * if its name is only known at runtime (e.g. `it.each`), `null` otherwise.
   */
  dynamicNamePattern: string | null;
  /** `expect` calls in the test, including the local helpers that it calls. */
  assertionCount: number;
  /** `act` calls, counted like assertions. Old baselines do not have it. */
  actCount?: number;
}

/** Identifies a test file whether it is `.spec`, `.test`, or `.jest`. */
export type TestFileId = string & { readonly [__testFileIdBrand]: true };

export function testFileId(path: RelativePath | string): TestFileId {
  return relativePath(path).replace(
    /\.(?:spec|test|jest)\.[cm]?ts(x?)$/,
    '$1',
  ) as string as TestFileId;
}

/** Jest says "pending" where Vitest says "skipped". */
export function toTestStatus(status: string): TestStatus {
  return status === 'passed' || status === 'failed' ? status : 'skipped';
}

declare const __testFileIdBrand: unique symbol;
