export type Condition =
  | { type: 'equals'; field: string; value: unknown }
  | { type: 'greaterThan'; field: string; value: number }
  | { type: 'includes'; field: string; value: unknown }
  | { type: 'and' | 'or'; conditions: Condition[] }
  | { type: 'not'; condition: Condition };

export type Answers = Record<string, unknown>;

export function evaluate(condition: Condition, answers: Answers): boolean {
  switch (condition.type) {
    case 'equals':
      return answers[condition.field] === condition.value;
    case 'greaterThan': {
      const answer = answers[condition.field];
      return typeof answer === 'number' && answer > condition.value;
    }
    case 'includes': {
      const answer = answers[condition.field];
      return Array.isArray(answer) && answer.includes(condition.value);
    }
    case 'and':
      return condition.conditions.every((child) => evaluate(child, answers));
    case 'or':
      return condition.conditions.some((child) => evaluate(child, answers));
    case 'not':
      return !evaluate(condition.condition, answers);
  }
}

export function getUsedFields(condition: Condition): string[] {
  switch (condition.type) {
    case 'and':
    case 'or':
      return [...new Set(condition.conditions.flatMap(getUsedFields))];
    case 'not':
      return getUsedFields(condition.condition);
    default:
      return [condition.field];
  }
}
