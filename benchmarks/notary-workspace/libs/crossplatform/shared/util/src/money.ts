export interface Money {
  cents: number;
  currency: 'EUR' | 'CHF';
}

export function euros(amount: number): Money {
  return { cents: Math.round(amount * 100), currency: 'EUR' };
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new Error(`Cannot add ${b.currency} to ${a.currency}`);
  }
  return { cents: a.cents + b.cents, currency: a.currency };
}

/** Splits an amount without losing cents: the first shares get the remainder. */
export function splitMoney(money: Money, parts: number): Money[] {
  if (parts < 1) {
    throw new RangeError('parts must be at least 1');
  }
  const base = Math.floor(money.cents / parts);
  const remainder = money.cents - base * parts;
  return Array.from({ length: parts }, (_, index) => ({
    cents: base + (index < remainder ? 1 : 0),
    currency: money.currency,
  }));
}

export function formatMoney({ cents, currency }: Money): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const units = String(Math.floor(absolute / 100)).replace(/\B(?=(\d{3})+$)/g, ' ');
  const decimals = String(absolute % 100).padStart(2, '0');
  return `${sign}${units},${decimals} ${currency === 'EUR' ? '€' : 'CHF'}`;
}
