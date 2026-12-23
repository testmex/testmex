import { Injectable } from '@nestjs/common';

@Injectable()
export class OrganizationsService {
  async canAccess(userId: string, organizationId: string): Promise<boolean> {
    return userId === 'admin' || organizationId === `org-${userId}`;
  }
}
