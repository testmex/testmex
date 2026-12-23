import type { AgentTransform } from './agent-transform';
import { Enricher } from './enricher';
import { Heuristic } from './heuristic';
import { Transform } from './transform';

export interface Pack {
  name: string;
  enrichers: Enricher[];
  heuristics: Heuristic[];
  transforms: Transform[];
  /** Applied by an agent, in this order, after all `transforms`. */
  agentTransforms: AgentTransform[];
}

export interface DefinePackArgs {
  name: string;
  enrichers?: Enricher[];
  heuristics?: Heuristic[];
  transforms?: Transform[];
  agentTransforms?: AgentTransform[];
}

export function definePack(args: DefinePackArgs): Pack {
  return {
    name: args.name,
    enrichers: args.enrichers ?? [],
    heuristics: args.heuristics ?? [],
    transforms: args.transforms ?? [],
    agentTransforms: args.agentTransforms ?? [],
  };
}
