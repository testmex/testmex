import { basename, dirname, join, relative } from 'node:path/posix';
import { findFileProject } from '../core/domain/find-file-project';
import { handoffPaths } from '../core/domain/handoff-paths';
import type { ReadonlyWorkspace } from '../core/domain/workspace';
import type {
  AgentTransform,
  AgentTransformGroup,
} from '../core/models/agent-transform';
import type {
  AgentTask,
  Handoff,
  HandoffProject,
} from '../core/models/handoff';
import type { RelativePath } from '../core/models/relative-path';
import type { RolledBackFile, TestFailure } from '../core/models/transform';
import type { FileSystem } from '../core/ports/file-system';
import { fileTags } from '../packs/core/identifiers';
import { renameJestToSpecFile } from '../packs/jest/jest-core';
import rolledBackRecipe from '../packs/jest/rolled-back.recipe.md?raw';
import { formatFindings } from './agent-task-planner';

const ROLLED_BACK_RECIPE = {
  fileName: 'rolled-back.md',
  content: rolledBackRecipe,
};

/**
 * Below this number of files to edit, starting subagents costs more than it
 * saves. Above, a single agent keeps on reading again all it has read so far.
 */
const SUBAGENTS_FILE_THRESHOLD = 10;

export class HandoffWriter {
  private readonly _agentTransforms: AgentTransform[];
  private readonly _fileSystem: FileSystem;

  constructor(args: {
    agentTransforms: AgentTransform[];
    fileSystem: FileSystem;
  }) {
    this._agentTransforms = args.agentTransforms;
    this._fileSystem = args.fileSystem;
  }

  async write({
    groups,
    rolledBackFiles,
    tasksByProject,
    workspace,
  }: {
    groups: AgentTransformGroup[];
    rolledBackFiles: RolledBackFile[];
    tasksByProject: ReadonlyMap<RelativePath, AgentTask[]>;
    workspace: ReadonlyWorkspace;
  }): Promise<Handoff> {
    const handoff: Handoff = {
      version: 1,
      groups,
      projects: _buildProjects({ rolledBackFiles, tasksByProject, workspace }),
    };

    await this._fileSystem.writeFile(handoffPaths.gitignore, '*\n');
    await this._fileSystem.writeFile(
      handoffPaths.report,
      JSON.stringify(handoff, null, 2),
    );
    await this._fileSystem.writeFile(
      handoffPaths.summary,
      _formatSummary(handoff),
    );

    for (const { attempt, attemptPath } of rolledBackFiles) {
      await this._fileSystem.writeFile(
        handoffPaths.attempt(attemptPath),
        attempt,
      );
    }

    for (const project of handoff.projects) {
      const path = handoffPaths.projectTasks(project.path);
      if (isDone(project)) {
        /* It might be there from a previous run. */
        await this._fileSystem.deleteFile(path);
      } else {
        await this._fileSystem.writeFile(path, _formatProject(project));
      }
    }

    for (const { content, fileName } of [
      ROLLED_BACK_RECIPE,
      ...this._agentTransforms.map(({ recipe }) => recipe),
    ]) {
      await this._fileSystem.writeFile(handoffPaths.recipe(fileName), content);
    }

    return handoff;
  }
}

export function isDone(project: HandoffProject): boolean {
  return project.rolledBack.length === 0 && project.tasks.length === 0;
}

function _buildProjects({
  rolledBackFiles,
  tasksByProject,
  workspace,
}: {
  rolledBackFiles: RolledBackFile[];
  tasksByProject: ReadonlyMap<RelativePath, AgentTask[]>;
  workspace: ReadonlyWorkspace;
}): HandoffProject[] {
  const files = workspace.files.map((file) => ({
    ...file,
    project: findFileProject(file),
  }));
  const projects = new Map(
    files.map(({ project }) => [project.path, project] as const),
  );

  return [...projects.values()]
    .map((project): HandoffProject => {
      const projectFiles = files.filter(
        (file) => file.project.path === project.path,
      );
      const testPaths = projectFiles
        .filter(({ tags }) => tags.includes(fileTags.test))
        .map(({ path }) => path);
      const configPath = projectFiles.find(({ tags }) =>
        tags.includes(fileTags.vitestConfig),
      )?.path;

      return {
        ...project,
        testCommand:
          configPath === undefined ? null : _createTestCommand(configPath),
        migrated: testPaths.filter(
          (path) => renameJestToSpecFile(path) === null,
        ),
        rolledBack: rolledBackFiles
          .filter(({ path }) => testPaths.includes(path))
          .map(({ attemptPath, failures, path }) => ({
            path,
            target: attemptPath,
            attempt: handoffPaths.attempt(attemptPath),
            recipe: handoffPaths.recipe(ROLLED_BACK_RECIPE.fileName),
            failures,
          })),
        tasks: tasksByProject.get(project.path) ?? [],
      };
    })
    .filter(
      (project) =>
        project.migrated.length > 0 ||
        project.testCommand !== null ||
        !isDone(project),
    )
    .sort((a, b) => a.path.localeCompare(b.path));
}

function _createTestCommand(configPath: RelativePath): string[] {
  const projectPath = dirname(configPath) as RelativePath;

  return [
    'npx',
    'vitest',
    'run',
    '--config',
    basename(configPath),
    '--reporter=default',
    '--reporter=json',
    `--outputFile.json=${join(relative(projectPath, '.') || '.', handoffPaths.testReport(projectPath))}`,
  ];
}

function _formatSummary(handoff: Handoff): string {
  const remainingProjects = handoff.projects.filter(
    (project) => !isDone(project),
  );
  const migratedCount = handoff.projects.reduce(
    (count, { migrated }) => count + migrated.length,
    0,
  );
  const filesToEdit = new Set(
    remainingProjects.flatMap(({ rolledBack, tasks }) => [
      ...rolledBack.map(({ target }) => target),
      ...tasks.flatMap(({ files }) => files.map(({ path }) => path)),
    ]),
  );

  if (remainingProjects.length === 0) {
    return `\
# Vitestify handoff

${migratedCount} test files are on Vitest. Nothing is left to do.

Run \`npx @testmex/vitestify --check\`, then \`npx @testmex/vitestify --cleanup\` to remove Jest.
`;
  }

  return `\
# Vitestify handoff

${migratedCount} test files are on Vitest. ${filesToEdit.size} files in ${remainingProjects.length} projects need an agent.

Vitestify already found the files that need an agent: do not look for others.

| Project | Rolled back files | Tasks | Instructions |
| --- | --- | --- | --- |
${remainingProjects
  .map(
    ({ path, rolledBack, tasks }) =>
      `| ${path} | ${rolledBack.length} | ${tasks.map(({ files, transform }) => `${transform} (${files.length})`).join(', ') || '-'} | ${handoffPaths.projectTasks(path)} |`,
  )
  .join('\n')}

## Workflow

${
  filesToEdit.size > SUBAGENTS_FILE_THRESHOLD && remainingProjects.length > 1
    ? `1. Install the dependencies that recipes ask for (see \`${dirname(handoffPaths.recipe('_'))}\`), before starting subagents: they can't do it at the same time. Then, start one subagent per project, in parallel, and handle projects with a few files yourself. Give it only the path of its instructions file: it is self-contained. Do not read the files of its project, neither before nor after.`
    : `1. Handle projects one after the other in this session, following their instructions file. There is not enough work to make subagents worth it.`
}
2. When all projects are done, run \`npx @testmex/vitestify --check\` and fix what it reports. Projects that are not in the table are already tested: there is nothing to do there.
3. Run \`npx @testmex/vitestify --cleanup\`. It removes Jest configs, setup files, and dependencies, then lists what still mentions them.

${_formatRules()}`;
}

function _formatProject(project: HandoffProject): string {
  return `\
# ${project.name ?? project.path}

Paths are relative to the workspace root.

## Rules

${_formatRules()}
## Steps

1. Read the recipes that are mentioned below, then apply them file by file: all tasks of a file at once.
2. Run the tests while you iterate with \`npx vitest run --config <config> <file>\` from \`${project.path}\`.
3. Run all the tests of the project. This writes the report that the check reads:

\`\`\`sh
(cd ${project.path} && ${project.testCommand?.join(' ') ?? 'npx vitest run'})
\`\`\`

4. From the workspace root, run \`npx @testmex/vitestify --check --project ${project.path}\` and fix what it reports.

Do not remove Jest configs, nor add or remove dependencies that others might be using: Jest is removed once, for the whole workspace.
${_formatRolledBackFiles(project)}${_formatTasks(project)}`;
}

function _formatRules(): string {
  return `\
- Do not add, remove, rename, skip, or focus tests, and do not weaken their assertions. The check compares them to what they were on Jest.
- Do not edit the code under test, nor \`${dirname(handoffPaths.report)}\`.
- If a finding is legitimate, add \`// vitestify-ignore <task>: <reason>\` above it. The reasons are reported to the user.
`;
}

function _formatRolledBackFiles({ rolledBack }: HandoffProject): string {
  if (rolledBack.length === 0) {
    return '';
  }

  return `
## Rolled back files

Recipe: \`${rolledBack[0].recipe}\`
${rolledBack
  .map(
    ({ attempt, failures, path, target }) => `
### ${path}

- Start from: \`${attempt}\`
- Write to: \`${target}\`, then delete \`${path}\`

\`\`\`
${_formatFailures(failures)}
\`\`\`
`,
  )
  .join('')}`;
}

/** Tests of a file often fail for the same reason: do not repeat it. */
function _formatFailures(failures: readonly TestFailure[]): string {
  const testsByReason = new Map<string, { message: string; tests: string[] }>();

  for (const { message, test } of failures) {
    const reason = message.replace(/^\s+at .*$/gm, '').trim();
    const group = testsByReason.get(reason) ?? { message, tests: [] };
    testsByReason.set(reason, group);
    if (test !== null) {
      group.tests.push(`✗ ${test}`);
    }
  }

  return [...testsByReason.values()]
    .map(({ message, tests }) => [...tests, message].join('\n'))
    .join('\n\n');
}

function _formatTasks({ tasks }: HandoffProject): string {
  return tasks
    .map(
      ({ files, recipe, transform }) => `
## ${transform}

Recipe: \`${recipe}\`

${files
  .map(({ findings, path }) => `- ${path}: ${formatFindings(findings)}`)
  .join('\n')}
`,
    )
    .join('');
}
