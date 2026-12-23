export class MissingVariableError extends Error {
  constructor(readonly variable: string) {
    super(`Missing variable "${variable}"`);
    this.name = 'MissingVariableError';
  }
}

export type Filter = (value: string) => string;

const FILTERS: Record<string, Filter> = {
  upper: (value) => value.toUpperCase(),
  quote: (value) => `« ${value} »`,
};

export function renderTemplate(
  template: string,
  variables: Record<string, string>,
  { onMissing }: { onMissing?: (variable: string) => string } = {},
): string {
  return template.replace(/\{\{\s*(\w+)(?:\s*\|\s*(\w+))?\s*\}\}/g, (_, name: string, filter?: string) => {
    const value = variables[name] ?? onMissing?.(name);
    if (value === undefined) {
      throw new MissingVariableError(name);
    }
    return filter ? (FILTERS[filter]?.(value) ?? value) : value;
  });
}
