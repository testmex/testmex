import { parseArgs } from 'node:util';
import {
  AGENT_TRANSFORM_GROUPS,
  isAgentTransformGroup,
  type AgentTransformGroup,
} from './core/models/agent-transform';

export const USAGE = `\
Usage: vitestify [options]

Migrates tests from Jest to Vitest.

Options:
  --report           migrate, then write what is left to an agent in .vitestify
  --with <group>     add opt-in agent tasks to the report (${AGENT_TRANSFORM_GROUPS.join(', ')})
  --check            check that the migration is complete and did not lose tests
  --cleanup          once the check passes, remove Jest configs and dependencies
  --project <name>   only check this project (name or path)
  --help             show this message`;

export type CliArgs =
  | { command: 'help' }
  | { command: 'run' }
  | { command: 'report'; groups: AgentTransformGroup[] }
  | { command: 'check'; project?: string }
  | { command: 'cleanup' };

export function parseCliArgs(args: string[]): CliArgs {
  const { values } = parseArgs({
    args,
    options: {
      check: { type: 'boolean' },
      cleanup: { type: 'boolean' },
      help: { type: 'boolean' },
      project: { type: 'string' },
      report: { type: 'boolean' },
      with: { type: 'string', multiple: true },
    },
  });

  if (values.help) {
    return { command: 'help' };
  }

  if (
    [values.report, values.check, values.cleanup].filter(Boolean).length > 1
  ) {
    throw new Error('--report, --check, and --cleanup are exclusive.');
  }

  if (values.with !== undefined && !values.report) {
    throw new Error('--with requires --report.');
  }

  if (values.project !== undefined && !values.check) {
    throw new Error('--project requires --check.');
  }

  if (values.cleanup) {
    return { command: 'cleanup' };
  }

  if (values.check) {
    return { command: 'check', project: values.project };
  }

  if (values.report) {
    return {
      command: 'report',
      groups: (values.with ?? []).map((group) => {
        if (!isAgentTransformGroup(group)) {
          throw new Error(
            `Unknown group "${group}". Available groups: ${AGENT_TRANSFORM_GROUPS.join(', ')}`,
          );
        }
        return group;
      }),
    };
  }

  return { command: 'run' };
}
