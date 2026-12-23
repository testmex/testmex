import type { Money } from '@notary/shared-util';

export function isEuros(received: Money, amount: number) {
  const pass = received.currency === 'EUR' && received.cents === Math.round(amount * 100);
  return {
    pass,
    message: () => `expected ${received.cents / 100} ${received.currency} ${pass ? 'not ' : ''}to be ${amount} EUR`,
  };
}
