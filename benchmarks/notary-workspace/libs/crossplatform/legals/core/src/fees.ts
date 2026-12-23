import { addMoney, euros, type Money } from '@notary/shared-util';

/* Made-up brackets. */
const BRACKETS = [
  { upTo: 10_000, rate: 0.04 },
  { upTo: 50_000, rate: 0.02 },
  { upTo: Infinity, rate: 0.01 },
];

export interface Fees {
  emoluments: Money;
  taxes: Money;
  total: Money;
}

export function computeFees({ price, isNew = false }: { price: number; isNew?: boolean }): Fees {
  if (price < 0) {
    throw new Error('price must be positive');
  }

  let previous = 0;
  let emoluments = 0;
  for (const { rate, upTo } of BRACKETS) {
    emoluments += Math.max(0, Math.min(price, upTo) - previous) * rate;
    previous = upTo;
  }

  const fees = { emoluments: euros(emoluments), taxes: euros(price * (isNew ? 0.007 : 0.058)) };
  return { ...fees, total: addMoney(fees.emoluments, fees.taxes) };
}
