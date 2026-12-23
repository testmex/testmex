import auditLog from './audit-log';
import { ContractNotFoundError, InvalidTransitionError, type Contract, type ContractStatus } from './contract';
import type { ContractsRepository } from './contracts.repository';
import { isValidEmail, sendMail } from './mailer';

const TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  draft: ['validated'],
  validated: ['draft', 'signed'],
  signed: [],
};

export class ContractsService {
  constructor(private readonly _repository: ContractsRepository) {}

  async getContract(id: string): Promise<Contract> {
    const contract = await this._repository.find(id);
    if (contract === null) {
      throw new ContractNotFoundError(id);
    }
    return contract;
  }

  async changeStatus(id: string, status: ContractStatus): Promise<Contract> {
    const contract = await this.getContract(id);
    if (!TRANSITIONS[contract.status].includes(status)) {
      throw new InvalidTransitionError(contract.status, status);
    }

    const updated = { ...contract, status };
    await this._repository.save(updated);
    auditLog('contract-status-changed', { id, from: contract.status, to: status });

    if (status === 'signed') {
      await this._notify(updated);
    }
    return updated;
  }

  private async _notify({ emails, title }: Contract): Promise<void> {
    await Promise.all(emails.filter(isValidEmail).map((to) => sendMail({ to, subject: `${title} est signé` })));
  }
}
