import { describe, expect, it } from 'vitest';
import { definesJestProjects } from './jest-ast-utils';

describe(definesJestProjects, () => {
  it('detects aggregators', () => {
    expect
      .soft(definesJestProjects(`module.exports = { projects: ['libs/*'] };`))
      .toBe(true);
    expect
      .soft(
        definesJestProjects(
          `export default async () => ({ projects: await getJestProjectsAsync() });`,
        ),
      )
      .toBe(true);
  });

  it('does not take a project config for an aggregator', () => {
    expect
      .soft(
        definesJestProjects(`module.exports = { displayName: 'projects' };`),
      )
      .toBe(false);
    expect.soft(definesJestProjects(``)).toBe(false);
  });
});
