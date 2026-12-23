import { basename, dirname, join, relative } from 'node:path/posix';
import { findFileProject } from '../core/domain/find-file-project';
import { handoffPaths } from '../core/domain/handoff-paths';
import type { ReadonlyWorkspace } from '../core/domain/workspace';
import type {
  AgentTransform,
  AgentTransformGroup,
  Recipe,
} from '../core/models/agent-transform';
import type {
  AgentTask,
  Handoff,
  HandoffOptions,
  HandoffProject,
} from '../core/models/handoff';
import type { RelativePath } from '../core/models/relative-path';
import type { RolledBackFile, TestFailure } from '../core/models/transform';
import type { FileSystem } from '../core/ports/file-system';
import { fileTags } from '../packs/core/identifiers';
import { renameJestToSpecFile } from '../packs/jest/jest-core';
import rolledBackRecipe from '../packs/jest/rolled-back.recipe.md?raw';
import rolledBackAngularRecipe from '../packs/jest/rolled-back-angular.recipe.md?raw';

const ROLLED_BACK_RECIPE: Recipe = {
  fileName: 'rolled-back.md',
  content: rolledBackRecipe,
  details: [
    { fileName: 'rolled-back-angular.md', content: rolledBackAngularRecipe },
  ],
};

const RULES = `\
# Rules

- Keep the same tests, with the same titles and assertions: the check compares them to Jest.
- Do not edit the code under test, nor \`${dirname(handoffPaths.rules)}\`.
- Edit each file once, for all its recipes. Start with helpers that tests share.
- To keep a line that vitestify reports, add \`// vitestify-ignore <recipe>: <reason>\` above it. The user reviews the reasons.
- Leave Jest configs and dependencies: \`--cleanup\` removes them.
`;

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
      projects: _buildProjects({ rolledBackFiles, tasksByProject, workspace }),
    };

    await this._fileSystem.writeFile(handoffPaths.gitignore, '*\n');
    await this._fileSystem.writeFile(
      handoffPaths.options,
      JSON.stringify({ groups } satisfies HandoffOptions),
    );
    await this._fileSystem.writeFile(handoffPaths.rules, RULES);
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

    const recipes = [
      ROLLED_BACK_RECIPE,
      ...this._agentTransforms.map(({ recipe }) => recipe),
    ];
    for (const { content, fileName } of recipes.flatMap((recipe) => [
      recipe,
      ...(recipe.details ?? []),
    ])) {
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
            attempt: handoffPaths.attempt(attemptPath),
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

function _formatSummary({ projects }: Handoff): string {
  const remainingProjects = projects.filter((project) => !isDone(project));
  const migratedCount = projects.reduce(
    (count, { migrated }) => count + migrated.length,
    0,
  );
  const steps = [
    ...(remainingProjects.length > 0
      ? [
          `Read the [rules](${_link(handoffPaths.summary, handoffPaths.rules)}), then follow the file of each project.`,
        ]
      : []),
    'Run `npx @testmex/vitestify --check`, and fix what it reports.',
    'Run `npx @testmex/vitestify --cleanup` to remove Jest, and review what it lists.',
  ];

  return `\
# Vitestify handoff

${migratedCount} test files are on Vitest. ${
    remainingProjects.length === 0
      ? 'Nothing is left to migrate.'
      : `This is all that is left:

${remainingProjects
  .map(
    (project) =>
      `- [${project.path}](${_link(handoffPaths.summary, handoffPaths.projectTasks(project.path))}): ${_getFilesToEdit(project).length} files`,
  )
  .join('\n')}`
  }

${_formatSharedErrors(projects)}${steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}
`;
}

/** Fixing these once, e.g. in the config, unlocks many files. */
function _formatSharedErrors(projects: HandoffProject[]): string {
  const sharedErrors = _groupByFailures(
    projects.flatMap(({ rolledBack }) => rolledBack),
  ).filter(
    ({ files }) =>
      projects.filter(({ rolledBack }) =>
        rolledBack.some((file) => files.includes(file)),
      ).length > 1,
  );

  return sharedErrors
    .map(
      ({ failures, files }) => `\
${files.length} files of many projects fail with the same error. Fix it first:

\`\`\`
${failures}
\`\`\`

`,
    )
    .join('');
}

function _formatProject(project: HandoffProject): string {
  return [
    `# ${project.path}`,
    `Follow the [rules](${_linkFromProject(project, handoffPaths.rules)}). Paths are relative to the project.`,
    ..._formatTasks(project),
    ..._formatRolledBackFiles(project),
    `## Verify

\`\`\`sh
${project.testCommand === null ? '' : `(cd ${project.path} && ${project.testCommand.join(' ')})\n`}npx @testmex/vitestify --check --project ${project.path}
\`\`\`
`,
  ].join('\n\n');
}

/** A row per file, as files are edited one by one, whatever the recipe. */
function _formatTasks(project: HandoffProject): string[] {
  const { tasks } = project;
  if (tasks.length === 0) {
    return [];
  }

  const paths = new Set(
    tasks.flatMap(({ files }) => files.map(({ path }) => path)),
  );
  const rows = [
    [
      'File',
      ...tasks.map(
        ({ recipe, transform }) =>
          `[${transform}](${_linkFromProject(project, recipe)})`,
      ),
    ],
    ['---', ...tasks.map(() => '---')],
    ...[...paths].map((path) => [
      relative(project.path, path),
      ...tasks.map(({ files }) => {
        const findings =
          files.find((file) => file.path === path)?.findings ?? [];
        return [...new Set(findings.map(({ line }) => line))].join(', ');
      }),
    ]),
  ];

  return [
    `Lines to migrate, with the recipe of each column:

${rows.map((row) => `| ${row.join(' | ')} |`).join('\n')}`,
  ];
}

function _formatRolledBackFiles(project: HandoffProject): string[] {
  const { rolledBack } = project;
  if (rolledBack.length === 0) {
    return [];
  }

  const recipePath = handoffPaths.recipe(ROLLED_BACK_RECIPE.fileName);
  return [
    `## Rolled back

These files failed on Vitest. Follow the [recipe](${_linkFromProject(project, recipePath)}), starting from the attempt.`,
    ..._groupByFailures(rolledBack).map(
      ({ failures, files }) => `\
${files
  .map(
    ({ attempt, path }) =>
      `${files.length > 1 ? '- ' : ''}${relative(project.path, path)} ([attempt](${_linkFromProject(project, attempt)}))`,
  )
  .join('\n')}${files.length > 1 ? '' : ':'}

\`\`\`
${failures}
\`\`\``,
    ),
  ];
}

/** Files often fail for the same reason, e.g. something missing in the config. */
function _groupByFailures(
  rolledBack: HandoffProject['rolledBack'],
): Array<{ failures: string; files: HandoffProject['rolledBack'] }> {
  const groups = new Map<string, HandoffProject['rolledBack']>();

  for (const file of rolledBack) {
    const failures = _formatFailures(file.failures);
    groups.set(failures, [...(groups.get(failures) ?? []), file]);
  }

  return [...groups].map(([failures, files]) => ({ failures, files }));
}

function _getFilesToEdit({ rolledBack, tasks }: HandoffProject): string[] {
  return [
    ...new Set([
      ...rolledBack.map(({ path }) => path),
      ...tasks.flatMap(({ files }) => files.map(({ path }) => path)),
    ]),
  ];
}

function _linkFromProject({ path }: HandoffProject, to: RelativePath): string {
  return _link(handoffPaths.projectTasks(path), to);
}

function _link(from: RelativePath, to: RelativePath): string {
  return relative(dirname(from), to);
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
