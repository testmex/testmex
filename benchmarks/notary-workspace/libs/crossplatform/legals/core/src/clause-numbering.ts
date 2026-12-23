export interface Clause {
  id: string;
  title: string;
  isHidden?: boolean;
  children?: Clause[];
}

const ROMAN: Array<[number, string]> = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];

export function toRoman(value: number): string {
  let remaining = value;
  let result = '';
  for (const [number, symbol] of ROMAN) {
    while (remaining >= number) {
      result += symbol;
      remaining -= number;
    }
  }
  return result;
}

/** Hidden clauses do not consume a number. */
export function numberClauses(clauses: Clause[], prefix = ''): Map<string, string> {
  const numbers = new Map<string, string>();
  let index = 0;
  for (const clause of clauses) {
    if (clause.isHidden) {
      continue;
    }
    index++;
    const number = prefix ? `${prefix}.${index}` : toRoman(index);
    numbers.set(clause.id, number);
    for (const [id, childNumber] of numberClauses(clause.children ?? [], number)) {
      numbers.set(id, childNumber);
    }
  }
  return numbers;
}
