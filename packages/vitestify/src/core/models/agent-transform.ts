import type { FindingType } from './finding';
import type { Heuristic } from './heuristic';

/**
 * A migration that vitestify detects but does not apply.
 *
 * The heuristic decides where the migration applies, and the recipe tells the
 * agent how to apply it. Once the agent is done, the same heuristic must not
 * find anything anymore: it is both the scope and the done-check.
 */
export interface AgentTransform {
  name: string;
  /** Opt-in group. Transforms of a group only run when it is requested. */
  group: AgentTransformGroup;
  findingType: FindingType;
  heuristic: Heuristic;
  recipe: Recipe;
}

export const AGENT_TRANSFORM_GROUPS = ['browser-mode'] as const;

export type AgentTransformGroup = (typeof AGENT_TRANSFORM_GROUPS)[number];

export interface Recipe {
  fileName: string;
  content: string;
  /** What only some migrations need. The content links to them. */
  details?: Recipe[];
}

export function defineAgentTransform(args: AgentTransform): AgentTransform {
  return args;
}

export function isAgentTransformGroup(
  value: string,
): value is AgentTransformGroup {
  return AGENT_TRANSFORM_GROUPS.includes(value as AgentTransformGroup);
}
