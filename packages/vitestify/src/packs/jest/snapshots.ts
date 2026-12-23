import { basename, dirname, join } from 'node:path/posix';
import {
  relativePath,
  type RelativePath,
} from '../../core/models/relative-path';
import type { TestTitle } from '../../infra/ast/static-tests';

const HEADER_PATTERN = /^\/\/ Jest Snapshot v1.*$/m;
const VITEST_HEADER =
  '// Vitest Snapshot v1, https://vitest.dev/guide/snapshot.html';
const ENTRY_PATTERN =
  /^exports\[`((?:\\[\s\S]|[^`\\])*)`\] = `((?:\\[\s\S]|[^`\\])*)`;$/gm;

const VITEST_SEPARATOR = ' > ';

/**
 * Names snapshots like Vitest does. Otherwise, Vitest does not find them and
 * writes new ones instead of comparing.
 *
 * @example
 * `suite test: hint 1` → `suite > test > hint 1`
 */
export function renameSnapshots({
  content,
  tests,
}: {
  content: string;
  /** Titles of the suites and the test, for each test of the file. */
  tests: TestTitle[][];
}): string {
  if (!isJestSnapshot(content)) {
    return content;
  }

  return content
    .replace(HEADER_PATTERN, VITEST_HEADER)
    .replace(ENTRY_PATTERN, (entry, escapedKey: string) => {
      const key = _toVitestKey({ key: _unescape(escapedKey), tests });
      return key === null
        ? entry
        : entry.replace(`\`${escapedKey}\``, () => `\`${_escape(key)}\``);
    });
}

export function isJestSnapshot(content: string): boolean {
  return HEADER_PATTERN.test(content);
}

export interface DuplicateSnapshot {
  jestKey: string;
  hasSameValue: boolean;
}

/** Finds snapshots that Vitest wrote next to the ones from Jest. */
export function findDuplicateSnapshots(content: string): DuplicateSnapshot[] {
  const entries = [...content.matchAll(ENTRY_PATTERN)].map(
    ([, key, value]) => ({ key: _unescape(key), value }),
  );
  const vitestEntries = entries.filter(({ key }) =>
    key.includes(VITEST_SEPARATOR),
  );

  return entries.flatMap(({ key, value }) => {
    const vitestEntry = vitestEntries.find(
      (entry) =>
        entry.key !== key && _normalizeKey(entry.key) === _normalizeKey(key),
    );
    return vitestEntry === undefined || key.includes(VITEST_SEPARATOR)
      ? []
      : [{ jestKey: key, hasSameValue: vitestEntry.value === value }];
  });
}

export function getSnapshotPath(testPath: RelativePath): RelativePath {
  return relativePath(
    join(dirname(testPath), '__snapshots__', `${basename(testPath)}.snap`),
  );
}

export function getSnapshotTestPath(snapshotPath: RelativePath): RelativePath {
  return relativePath(
    join(dirname(dirname(snapshotPath)), basename(snapshotPath, '.snap')),
  );
}

function _toVitestKey({
  key,
  tests,
}: {
  key: string;
  tests: TestTitle[][];
}): string | null {
  /* A test can be named like another one with a hint: try without hint first. */
  for (const hintPattern of ['', ': ([\\s\\S]+)']) {
    for (const titles of tests) {
      /* With many unknown titles, there is no telling where each one ends. */
      if (titles.filter(({ isDynamic }) => isDynamic).length > 1) {
        continue;
      }

      const match = key.match(
        new RegExp(
          `^${titles.map(({ pattern }) => `(${pattern})`).join(' ')}${hintPattern} (\\d+)$`,
        ),
      );
      if (match !== null) {
        const names = match.slice(1, -1);
        return `${names.join(VITEST_SEPARATOR)} ${match.at(-1)}`;
      }
    }
  }

  return null;
}

function _normalizeKey(key: string): string {
  return key.replaceAll(VITEST_SEPARATOR, ' ').replaceAll(': ', ' ');
}

function _unescape(text: string): string {
  return text.replace(/\\([`\\]|\$\{)/g, '$1');
}

function _escape(text: string): string {
  return text.replace(/`|\\|\$\{/g, '\\$&');
}
