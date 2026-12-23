import type { RelativePath } from './relative-path';

export type FindingType = string & { readonly [__findingTypeBrand]: true };

export function findingType(type: string): FindingType {
  return type as FindingType;
}

declare const __findingTypeBrand: unique symbol;

// TIDUP: move to heuristic.ts
export interface HeuristicResult {
  findings: Finding[];
}

export interface Finding {
  type: FindingType;
  filePath: RelativePath;
  /** 1-based line. Only set by heuristics that locate their findings. */
  line?: number;
  /** What was found, in a few words. */
  message?: string;
}
