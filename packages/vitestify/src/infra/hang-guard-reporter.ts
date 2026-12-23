import type { ChildProcess } from 'node:child_process';

/** Tests time out way before. */
const IDLE_LIMIT_MS = 120_000;
const CHECK_INTERVAL_MS = 1_000;

export const HUNG_FILE_PREFIX = 'vitestify: hung file ';

/**
 * Vitest waits forever for workers that can't stop, e.g. when a test fakes the
 * timers that Vitest needs itself. This reporter stops them, so that Vitest
 * finishes its report, and prints the files that they were running.
 */
export default class HangGuardReporter {
  private readonly _findWorkers: () => Worker[];
  private _interval?: NodeJS.Timeout;
  private _lastActivity = Date.now();

  /* Vitest instantiates reporters with their options. */
  constructor({ findWorkers = _findVitestWorkers }: HangGuardOptions = {}) {
    this._findWorkers = findWorkers;
  }

  onInit(): void {
    this._interval = setInterval(() => {
      if (Date.now() - this._lastActivity >= IDLE_LIMIT_MS) {
        this._trackActivity();
        this._findWorkers().forEach((worker) => worker.kill('SIGKILL'));
      }
    }, CHECK_INTERVAL_MS);
    this._interval.unref();
  }

  onTestModuleQueued(): void {
    this._trackActivity();
  }

  onTestModuleCollected(): void {
    this._trackActivity();
  }

  onTestCaseResult(): void {
    this._trackActivity();
  }

  onTestModuleEnd(): void {
    this._trackActivity();
  }

  onTestRunEnd(
    _testModules: unknown,
    errors: ReadonlyArray<{ cause?: unknown }>,
  ): void {
    clearInterval(this._interval);

    for (const { cause } of errors) {
      const path = /SIGKILL .* while running test file (.+)$/.exec(
        (cause as Error | undefined)?.message ?? '',
      )?.[1];
      if (path !== undefined) {
        console.log(`${HUNG_FILE_PREFIX}${path}`);
      }
    }
  }

  private _trackActivity(): void {
    this._lastActivity = Date.now();
  }
}

type Worker = Pick<ChildProcess, 'kill'>;

interface HangGuardOptions {
  findWorkers?: () => Worker[];
}

/** Vitest does not expose its workers. */
function _findVitestWorkers(): Worker[] {
  const { _getActiveHandles } = process as unknown as {
    _getActiveHandles?: () => Array<Partial<ChildProcess>>;
  };

  return (_getActiveHandles?.call(process) ?? []).filter(
    (handle): handle is ChildProcess =>
      handle.spawnargs?.some((arg) => /vitest.*workers/.test(arg)) ?? false,
  );
}
