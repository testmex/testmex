import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Clock } from './clock';
import { OperationsService } from './operations.service';
import { OrganizationsService } from './organizations.service';

describe('OperationsService', () => {
  it('creates an operation', async () => {
    const { service } = await setup();

    expect(await service.create('ada', { title: 'Vente', organizationId: 'org-ada' })).toEqual({
      id: 'op-1',
      title: 'Vente',
      organizationId: 'org-ada',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('checks access when creating', async () => {
    const { organizations, service } = await setup();
    const canAccess = jest.spyOn(organizations, 'canAccess').mockResolvedValue(false);

    await expect(service.create('ada', { title: 'Vente', organizationId: 'org-ada' })).rejects.toThrow(
      ForbiddenException,
    );
    expect(canAccess).toHaveBeenCalledWith('ada', 'org-ada');
  });

  it('does not leak operations of others', async () => {
    const { service } = await setup();
    const { id } = await service.create('ada', { title: 'Vente', organizationId: 'org-ada' });

    await expect(service.find('grace', id)).rejects.toThrow(ForbiddenException);
    await expect(service.find('admin', id)).resolves.toMatchObject({ title: 'Vente' });
  });

  it('fails when the operation does not exist', async () => {
    const { service } = await setup();

    await expect(service.find('ada', 'nope')).rejects.toThrow(NotFoundException);
  });

  async function setup() {
    const module = await Test.createTestingModule({
      providers: [
        OperationsService,
        OrganizationsService,
        { provide: Clock, useValue: { now: jest.fn(() => new Date('2026-01-01')) } },
      ],
    }).compile();
    return { organizations: module.get(OrganizationsService), service: module.get(OperationsService) };
  }
});
