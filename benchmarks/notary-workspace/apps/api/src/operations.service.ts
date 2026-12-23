import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Clock } from './clock';
import { OrganizationsService } from './organizations.service';

export interface Operation {
  id: string;
  title: string;
  organizationId: string;
  createdAt: string;
}

@Injectable()
export class OperationsService {
  private readonly _operations = new Map<string, Operation>();

  constructor(
    private readonly _organizations: OrganizationsService,
    private readonly _clock: Clock,
  ) {}

  async create(userId: string, { organizationId, title }: { organizationId: string; title: string }) {
    await this._assertAccess(userId, organizationId);
    const operation: Operation = {
      id: `op-${this._operations.size + 1}`,
      title,
      organizationId,
      createdAt: this._clock.now().toISOString(),
    };
    this._operations.set(operation.id, operation);
    return operation;
  }

  async find(userId: string, id: string) {
    const operation = this._operations.get(id);
    if (operation === undefined) {
      throw new NotFoundException();
    }
    await this._assertAccess(userId, operation.organizationId);
    return operation;
  }

  private async _assertAccess(userId: string, organizationId: string) {
    if (!(await this._organizations.canAccess(userId, organizationId))) {
      throw new ForbiddenException();
    }
  }
}
