import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HangGuardReporter from './hang-guard-reporter';

describe(HangGuardReporter, () => {
  beforeEach(() => {
    vi.useFakeTimers();
    return () => vi.useRealTimers();
  });
  afterEach(() => vi.restoreAllMocks());

  it('stops workers after two minutes without activity', () => {
    const { kill, reporter } = setUp();

    reporter.onInit();
    vi.advanceTimersByTime(130_000);

    expect(kill).toHaveBeenCalledExactlyOnceWith('SIGKILL');
  });

  it('does not stop workers while tests are running', () => {
    const { kill, reporter } = setUp();

    reporter.onInit();
    vi.advanceTimersByTime(100_000);
    reporter.onTestCaseResult();
    vi.advanceTimersByTime(100_000);

    expect(kill).not.toHaveBeenCalled();
  });

  it('prints the files that blocked Vitest', () => {
    const { reporter } = setUp();
    const log = vi.spyOn(console, 'log').mockReturnValue();

    reporter.onTestRunEnd(
      [],
      [
        {
          cause: new Error(
            'Worker exited unexpectedly with signal SIGKILL during started state while running test file /ws/libs/a.spec.ts',
          ),
        },
        { cause: new Error('Something else') },
      ],
    );

    expect(log).toHaveBeenCalledExactlyOnceWith(
      'vitestify: hung file /ws/libs/a.spec.ts',
    );
  });
});

function setUp() {
  const kill = vi.fn();
  return {
    kill,
    reporter: new HangGuardReporter({ findWorkers: () => [{ kill }] }),
  };
}
