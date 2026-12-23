import { numberClauses, toRoman } from './clause-numbering';

describe('clause numbering', () => {
  test.each([[1, 'I'], [4, 'IV'], [9, 'IX'], [14, 'XIV'], [28, 'XXVIII']])('%i is %s', (value, expected) => {
    expect(toRoman(value)).toEqual(expected);
  });

  test('nested clauses', () => {
    const numbers = numberClauses([
      { id: 'parties', title: 'Parties', children: [{ id: 'seller', title: 'Vendeur' }, { id: 'buyer', title: 'Acquéreur' }] },
      { id: 'price', title: 'Prix' },
    ]);

    expect([...numbers]).toEqual([['parties', 'I'], ['seller', 'I.1'], ['buyer', 'I.2'], ['price', 'II']]);
  });

  test('hidden clauses are skipped with their children', () => {
    const numbers = numberClauses([
      { id: 'a', title: 'A', isHidden: true, children: [{ id: 'a1', title: 'A1' }] },
      { id: 'b', title: 'B' },
    ]);

    expect(numbers.has('a')).toBe(false);
    expect(numbers.has('a1')).toBe(false);
    expect(numbers.get('b')).toBe('I');
  });
});
