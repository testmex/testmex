import { addDays } from '@notary/shared-util';
import type { ContractsRepository } from './contracts.repository';

export class RemindersScheduler {
  private _timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly _repository: ContractsRepository,
    private readonly _remind: (args: { contractId: string; dueAt: Date }) => void,
  ) {}

  start(organizationId: string): void {
    this._timer = setInterval(async () => {
      const contracts = await this._repository.findByOrganization(organizationId);
      for (const { id, status } of contracts) {
        if (status === 'validated') {
          this._remind({ contractId: id, dueAt: addDays(new Date(), 7) });
        }
      }
    }, 60_000);
  }

  stop(): void {
    clearInterval(this._timer);
  }
}
