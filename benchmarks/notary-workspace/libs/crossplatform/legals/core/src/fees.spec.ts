import { computeFees } from './fees';

describe('computeFees', () => {
  it.each`
    price     | emoluments
    ${0}      | ${0}
    ${10000}  | ${400}
    ${50000}  | ${1200}
    ${250000} | ${3200}
  `('emoluments are $emoluments for $price', ({ price, emoluments }) => {
    expect(computeFees({ price }).emoluments).isEuros(emoluments);
  });

  it('taxes are lower for a new property', () => {
    expect(computeFees({ price: 100_000 }).taxes).isEuros(5800);
    expect(computeFees({ price: 100_000, isNew: true }).taxes).isEuros(700);
  });

  it('sums up', () => {
    const { total } = computeFees({ price: 100_000 });

    expect(total).isEuros(7500);
    expect(total).not.isEuros(7501);
  });

  it('refuses negative prices', () => {
    expect(() => computeFees({ price: -1 })).toThrow(/positive/);
  });
});
