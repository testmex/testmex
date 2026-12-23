export type ContractStatus = 'draft' | 'validated' | 'signed';

export interface Contract {
  id: string;
  title: string;
  status: ContractStatus;
  organizationId: string;
  emails: string[];
}

export class ContractNotFoundError extends Error {
  constructor(id: string) {
    super(`Contract ${id} not found`);
    this.name = 'ContractNotFoundError';
  }
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: ContractStatus,
    readonly to: ContractStatus,
  ) {
    super(`Cannot go from ${from} to ${to}`);
    this.name = 'InvalidTransitionError';
  }
}
