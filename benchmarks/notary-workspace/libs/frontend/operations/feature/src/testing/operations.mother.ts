import type { Operation } from '../operations.api';

export function createOperationFixture(overrides: Partial<Operation> = {}): Operation {
  return { id: 'op-1', title: 'Maison des Lilas', type: 'sale', price: 200_000, status: 'open', ...overrides };
}

export const OPERATIONS = [
  createOperationFixture(),
  createOperationFixture({ id: 'op-2', title: 'Appartement Bellecour', type: 'rental', price: 900 }),
  createOperationFixture({ id: 'op-3', title: 'Loft Confluence', price: 450_000, status: 'closed' }),
];
