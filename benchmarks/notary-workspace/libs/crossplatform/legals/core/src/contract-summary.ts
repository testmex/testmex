import { formatMoney } from '@notary/shared-util';
import { computeFees } from './fees';
import { formatParties, type Party } from './parties';

export interface Contract {
  title: string;
  price: number;
  parties: Party[];
  createdAt: Date;
}

export function summarize({ createdAt, parties, price, title }: Contract) {
  return {
    title,
    createdAt,
    seller: formatParties(parties.filter(({ role }) => role === 'seller')),
    buyer: formatParties(parties.filter(({ role }) => role === 'buyer')),
    fees: formatMoney(computeFees({ price }).total),
    toHtml: () => `<h1 class="title">${title}</h1>`,
  };
}
