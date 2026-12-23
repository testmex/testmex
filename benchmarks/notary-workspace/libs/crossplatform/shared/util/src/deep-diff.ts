export interface Difference {
  path: string;
  before: unknown;
  after: unknown;
}

export function deepDiff(before: unknown, after: unknown, path = ''): Difference[] {
  if (Object.is(before, after)) {
    return [];
  }
  if (isRecord(before) && isRecord(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys]
      .sort()
      .flatMap((key) => deepDiff(before[key], after[key], path ? `${path}.${key}` : key));
  }
  return [{ path, before, after }];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
