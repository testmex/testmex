import { describe, expect, it } from 'vitest';
import { parseCliArgs } from './cli-args';

describe(parseCliArgs, () => {
  it('runs by default', () => {
    expect(parseCliArgs([])).toEqual({ command: 'run' });
  });

  it('reports without opt-in groups by default', () => {
    expect(parseCliArgs(['--report'])).toEqual({
      command: 'report',
      groups: [],
    });
  });

  it('reports with opt-in groups', () => {
    expect(parseCliArgs(['--report', '--with', 'browser-mode'])).toEqual({
      command: 'report',
      groups: ['browser-mode'],
    });
  });

  it('refuses unknown groups', () => {
    expect(() => parseCliArgs(['--report', '--with', 'nope'])).toThrow(
      'Unknown group "nope". Available groups: browser-mode',
    );
  });

  it('checks the workspace or a project', () => {
    expect
      .soft(parseCliArgs(['--check']))
      .toEqual({ command: 'check', project: undefined });
    expect
      .soft(parseCliArgs(['--check', '--project', 'libs/ui']))
      .toEqual({ command: 'check', project: 'libs/ui' });
  });

  it('cleans up', () => {
    expect(parseCliArgs(['--cleanup'])).toEqual({ command: 'cleanup' });
  });

  it('shows help', () => {
    expect(parseCliArgs(['--check', '--help'])).toEqual({ command: 'help' });
  });

  it('refuses options that would be ignored', () => {
    expect
      .soft(() => parseCliArgs(['--report', '--check']))
      .toThrow('--report, --check, and --cleanup are exclusive.');
    expect
      .soft(() => parseCliArgs(['--with', 'browser-mode']))
      .toThrow('--with requires --report.');
    expect
      .soft(() => parseCliArgs(['--project', 'libs/ui']))
      .toThrow('--project requires --check.');
    expect.soft(() => parseCliArgs(['--chekc'])).toThrow("'--chekc'");
  });
});
