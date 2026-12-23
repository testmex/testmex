import { debounce } from './debounce';

jest.useFakeTimers({ legacyFakeTimers: true });

describe('debounce', () => {
  it('only calls once with the last arguments', () => {
    const fn = jest.fn();
    const debounced = debounce(fn, 200);

    debounced('a');
    debounced('b');
    expect(fn).not.toHaveBeenCalled();

    jest.runAllTimers();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith('b');
  });

  it('waits for the delay', () => {
    const fn = jest.fn();
    debounce(fn, 200)();

    jest.advanceTimersByTime(199);
    expect(fn).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalled();
  });

  it('can be cancelled', () => {
    const fn = jest.fn();
    const debounced = debounce(fn, 200);
    debounced();
    debounced.cancel();

    jest.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
  });
});
