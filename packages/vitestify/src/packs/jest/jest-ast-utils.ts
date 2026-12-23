import type { SgNode } from '@ast-grep/napi';
import { objectNodeToRecord as objectNodeToRecord } from '../../infra/ast/ast-utils';
import { SgEditor, type SgRootNode } from '../../infra/ast/sg-editor';

export function findJestConfig(
  root: SgRootNode,
): Record<string, SgNode> | undefined {
  const configNode = root.find('module.exports = $CONFIG')?.getMatch('CONFIG');

  return objectNodeToRecord(configNode);
}

/**
 * Returns whether a jest config is a workspace-level aggregator that lists
 * child projects instead of defining test settings for a single project.
 *
 * Nx and similar setups keep a root `jest.config.ts` that only exports
 * `projects`.
 *
 * @example
 * ```ts
 * // jest.config.ts — workspace aggregator, returns true
 * export default async (): Promise<Config> => ({
 *   projects: await getJestProjectsAsync(),
 * });
 *
 * // jest.config.js — workspace aggregator, returns true
 * module.exports = { projects: globSync('{apps,libs}/jest.config.ts') };
 *
 * // apps/my-app/jest.config.ts — project config, returns false
 * export default {
 *   setupFilesAfterEnv: ['./jest.setup.ts'],
 * };
 * ```
 */
export function definesJestProjects(content: string): boolean {
  const { root } = new SgEditor(content);
  const config = (
    root.find('export default $CONFIG') ?? root.find('module.exports = $CONFIG')
  )?.getMatch('CONFIG');

  return (
    config
      ?.findAll({ rule: { kind: 'pair' } })
      .some((node) => node.child(0)?.text() === 'projects') ?? false
  );
}
