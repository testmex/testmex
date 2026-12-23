import type { Contract } from '../contract';
import { ContractsRepository } from '../contracts.repository';

export class ContractsRepositoryFake extends ContractsRepository {
  private _contracts: Contract[] = [];

  configure(contracts: Contract[]): void {
    this._contracts = contracts;
  }

  async find(id: string) {
    return this._contracts.find((contract) => contract.id === id) ?? null;
  }

  async findByOrganization(organizationId: string) {
    return this._contracts.filter((contract) => contract.organizationId === organizationId);
  }

  async save(contract: Contract) {
    this._contracts = [...this._contracts.filter(({ id }) => id !== contract.id), contract];
  }
}

export function createContract(overrides: Partial<Contract> = {}): Contract {
  return {
    id: 'c1',
    title: 'Compromis de vente',
    status: 'draft',
    organizationId: 'o1',
    emails: ['ada@example.com'],
    ...overrides,
  };
}
