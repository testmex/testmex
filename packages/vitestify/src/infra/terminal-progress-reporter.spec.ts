import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ProgressTracker } from '../core/models/progress-tracker';
import { TerminalProgressReporter } from './terminal-progress-reporter';

describe(TerminalProgressReporter, () => {
  it('only logs the outcome of each step when not interactive', () => {
    const { log, notify, progressTracker } = setUp();

    const phase = progressTracker.beginTransforming({ transformCount: 1 });
    notify();
    const step = phase.createTransformStep({ name: 'jest-vi' });
    notify();
    step.setTransformedFileCount(1);
    notify();
    step.setTransformedFileCount(2);
    step.done();
    notify();
    phase.createActivityStep('Verifying').fail('failed');
    notify();

    expect(log.mock.calls.flat()).toEqual([
      'Transforming started',
      '[1/1] jest-vi · 2 files transformed',
      '✗ Verifying · failed',
    ]);
  });
});

function setUp() {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  onTestFinished(() => log.mockRestore());
  const progressTracker = new ProgressTracker();
  const reporter = new TerminalProgressReporter({ isInteractive: false });

  return {
    log,
    notify: () => reporter.notify(progressTracker.snapshot()),
    progressTracker,
  };
}
