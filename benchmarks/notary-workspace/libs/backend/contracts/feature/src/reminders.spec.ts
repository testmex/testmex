import { RemindersScheduler } from './reminders';
import { ContractsRepositoryFake, createContract } from './testing/contracts.repository.fake';

describe('RemindersScheduler', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-05-01T00:00:00Z') });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reminds validated contracts every minute', async () => {
    const { remind, scheduler } = setup();
    scheduler.start('o1');

    await jest.advanceTimersByTimeAsync(60_000);
    expect(remind).toHaveBeenCalledTimes(1);
    expect(remind).toHaveBeenCalledWith({ contractId: 'c2', dueAt: new Date('2026-05-08T00:01:00Z') });

    await jest.advanceTimersByTimeAsync(120_000);
    expect(remind).toHaveBeenCalledTimes(3);
  });

  it('stops', async () => {
    const { remind, scheduler } = setup();
    scheduler.start('o1');
    scheduler.stop();

    await jest.advanceTimersByTimeAsync(60_000);

    expect(remind).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  function setup() {
    const repository = new ContractsRepositoryFake();
    repository.configure([
      createContract({ id: 'c1', status: 'draft' }),
      createContract({ id: 'c2', status: 'validated' }),
      createContract({ id: 'c3', status: 'validated', organizationId: 'o2' }),
    ]);
    const remind = jest.fn();
    return { remind, scheduler: new RemindersScheduler(repository, remind) };
  }
});
