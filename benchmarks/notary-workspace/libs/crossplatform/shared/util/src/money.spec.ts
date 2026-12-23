import { addMoney, euros, formatMoney, splitMoney } from './money';

describe('money', () => {
  it.each([
    [0, '0,00 €'],
    [12.5, '12,50 €'],
    [1234.05, '1 234,05 €'],
    [1234567, '1 234 567,00 €'],
    [-42, '-42,00 €'],
  ])('formats %d as %s', (amount, expected) => {
    expect(formatMoney(euros(amount))).toBe(expected);
  });

  it('formats swiss francs', () => {
    expect(formatMoney({ cents: 100, currency: 'CHF' })).toBe('1,00 CHF');
  });

  it.each([
    { total: { cents: 100, currency: 'EUR' } as const, parts: 3, shares: [34, 33, 33] },
    { total: { cents: 101, currency: 'EUR' } as const, parts: 3, shares: [34, 34, 33] },
    { total: { cents: 9, currency: 'EUR' } as const, parts: 1, shares: [9] },
  ])('splits $total in $parts', ({ total, parts, shares }) => {
    const result = splitMoney(total, parts);

    expect(result.map(({ cents }) => cents)).toEqual(shares);
    expect(result.reduce((sum, { cents }) => sum + cents, 0)).toBe(total.cents);
  });

  it('refuses to split in zero parts', () => {
    expect(() => splitMoney(euros(1), 0)).toThrow(RangeError);
    expect(() => splitMoney(euros(1), 0)).toThrow('parts must be at least 1');
  });

  it('adds amounts of the same currency', () => {
    expect(addMoney(euros(1.1), euros(2.2))).toEqual({ cents: 330, currency: 'EUR' });
  });

  it('refuses to mix currencies', () => {
    expect(() => addMoney(euros(1), { cents: 1, currency: 'CHF' })).toThrow('Cannot add CHF to EUR');
  });
});
