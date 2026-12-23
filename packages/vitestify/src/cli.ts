#!/usr/bin/env node

import { handoffPaths } from './core/domain/handoff-paths';
import { parseCliArgs, USAGE } from './cli-args';
import { formatCheckResult } from './pipeline/format-check-result';
import { isDone } from './pipeline/handoff-writer';
import { formatCleanupResult } from './pipeline/jest-cleaner';
import { Vitestify } from './pipeline/vitestify';

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));

  switch (args.command) {
    case 'help':
      console.log(USAGE);
      return;

    case 'run':
      await new Vitestify().run();
      return;

    case 'report': {
      /* Agents read all the output, and they only need the result. */
      const { projects } = await new Vitestify(
        process.stdout.isTTY ? {} : { progressReporter: null },
      ).report({ groups: args.groups });
      const remainingCount = projects.filter(
        (project) => !isDone(project),
      ).length;
      console.log(
        remainingCount === 0
          ? 'Nothing is left to do for an agent.'
          : `${remainingCount} projects need an agent. Next step: follow ${handoffPaths.summary}`,
      );
      return;
    }

    case 'cleanup':
      console.log(formatCleanupResult(await new Vitestify().cleanup()));
      return;

    case 'check': {
      const result = await new Vitestify().check({ project: args.project });
      console.log(formatCheckResult(result));
      process.exitCode = result.issues.length > 0 ? 1 : 0;
      return;
    }
  }
}
