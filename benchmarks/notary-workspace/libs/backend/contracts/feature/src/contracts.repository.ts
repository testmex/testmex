import type { Contract } from './contract';

export abstract class ContractsRepository {
  abstract find(id: string): Promise<Contract | null>;
  abstract findByOrganization(organizationId: string): Promise<Contract[]>;
  abstract save(contract: Contract): Promise<void>;
}
