/**
 * Subset of the JSON report that both Jest (`--json`) and Vitest
 * (`--reporter=json`) produce.
 */
export interface JsonTestReport {
  /** Epoch in milliseconds. */
  startTime?: number;
  testResults: JsonTestFileResult[];
}

export interface JsonTestFileResult {
  /** Absolute path of the test file. */
  name: string;
  status: string;
  /** Set when the file itself failed (e.g. import error). */
  message?: string;
  assertionResults?: JsonTestResult[];
}

export interface JsonTestResult {
  fullName: string;
  status: string;
  failureMessages?: string[] | null;
}

/** Tells whether an absolute path from a report designates the given file. */
export function isReportedFile(reportedPath: string, path: string): boolean {
  const normalizedPath = reportedPath.replaceAll('\\', '/');
  return normalizedPath === path || normalizedPath.endsWith(`/${path}`);
}

export function normalizeTestName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}
