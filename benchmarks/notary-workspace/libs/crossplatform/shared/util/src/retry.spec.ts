import { retry } from './retry';

describe('retry', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns the first success', async () => {
    const fn = jest.fn().mockResolvedValue('ok');

    await expect(retry(fn, { attempts: 3, delay: 100 })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('waits longer after each failure', async () => {
    const fn = jest
      .fn<Promise<string>, [number]>()
      .mockRejectedValueOnce(new Error('1'))
      .mockRejectedValueOnce(new Error('2'))
      .mockResolvedValue('ok');

    const result = retry(fn, { attempts: 3, delay: 100 });
    await jest.advanceTimersByTimeAsync(100);
    expect(fn).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(199);
    expect(fn).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1);

    expect(fn).toHaveBeenCalledTimes(3);
    expect(fn.mock.calls).toEqual([[1], [2], [3]]);
    expect(await result).toBe('ok');
  });

  it('gives up after the last attempt', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('down'));

    const result = expect(retry(fn, { attempts: 2, delay: 10 })).rejects.toThrow('down');
    await jest.runAllTimersAsync();
    await result;

    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('does not retry fatal errors', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('fatal'));

    await expect(
      retry(fn, { attempts: 5, delay: 10, shouldRetry: (error) => (error as Error).message !== 'fatal' }),
    ).rejects.toThrow('fatal');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
