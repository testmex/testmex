import auditLog from './audit-log';
import { ContractNotFoundError, InvalidTransitionError, type ContractStatus } from './contract';
import { ContractsService } from './contracts.service';
import { sendMail } from './mailer';
import { ContractsRepositoryFake, createContract } from './testing/contracts.repository.fake';

jest.mock('./audit-log', () => jest.fn());
jest.mock('./mailer', () => ({
  ...jest.requireActual('./mailer'),
  sendMail: jest.fn().mockResolvedValue({ id: 'mail' }),
}));

describe('ContractsService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('throws when the contract does not exist', async () => {
    const { service } = setup();

    await expect(service.getContract('nope')).rejects.toThrow(ContractNotFoundError);
  });

  it.each<[ContractStatus, ContractStatus]>([
    ['draft', 'validated'],
    ['validated', 'draft'],
    ['validated', 'signed'],
  ])('goes from %s to %s', async (from, to) => {
    const { repository, service } = setup({ status: from });

    await service.changeStatus('c1', to);

    expect((await repository.find('c1'))?.status).toBe(to);
    expect(auditLog).toHaveBeenCalledWith('contract-status-changed', { id: 'c1', from, to });
  });

  it.each<[ContractStatus, ContractStatus]>([
    ['draft', 'signed'],
    ['signed', 'draft'],
  ])('does not go from %s to %s', async (from, to) => {
    const { repository, service } = setup({ status: from });
    const save = jest.spyOn(repository, 'save');

    await expect(service.changeStatus('c1', to)).rejects.toEqual(new InvalidTransitionError(from, to));
    expect(save).not.toHaveBeenCalled();
    expect(auditLog).not.toHaveBeenCalled();
  });

  it('notifies valid emails once signed', async () => {
    const { service } = setup({ status: 'validated', emails: ['ada@example.com', 'nope', 'grace@example.com'] });

    await service.changeStatus('c1', 'signed');

    expect((sendMail as jest.Mock).mock.calls.map(([{ to }]) => to)).toEqual(['ada@example.com', 'grace@example.com']);
    expect(sendMail).toHaveBeenLastCalledWith({ to: 'grace@example.com', subject: 'Compromis de vente est signé' });
  });

  it('does not notify when saving fails', async () => {
    const { repository, service } = setup({ status: 'validated' });
    jest.spyOn(repository, 'save').mockRejectedValueOnce(new Error('db is down'));

    await expect(service.changeStatus('c1', 'signed')).rejects.toThrow('db is down');
    expect(sendMail).not.toHaveBeenCalled();
  });

  function setup(overrides: Parameters<typeof createContract>[0] = {}) {
    const repository = new ContractsRepositoryFake();
    repository.configure([createContract(overrides)]);
    return { repository, service: new ContractsService(repository) };
  }
});
