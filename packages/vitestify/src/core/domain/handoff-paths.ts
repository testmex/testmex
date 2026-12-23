import { join } from 'node:path/posix';
import { relativePath, type RelativePath } from '../models/relative-path';

/**
 * Everything in there is generated and ignored by git: Markdown for agents, and
 * JSON in `data` for vitestify.
 */
const HANDOFF_DIRECTORY = '.vitestify';

export const handoffPaths = {
  gitignore: _path('.gitignore'),
  summary: _path('HANDOFF.md'),
  rules: _path('RULES.md'),
  /* The suffix keeps attempts out of the `include` patterns of Vitest. */
  attempt: (path: RelativePath) => _path('attempts', `${path}.attempt`),
  recipe: (fileName: string) => _path('recipes', fileName),
  projectTasks: (projectPath: RelativePath) =>
    _path('projects', `${_slugify(projectPath)}.md`),
  /* What only vitestify reads. */
  baseline: _path('data', 'baseline.json'),
  options: _path('data', 'options.json'),
  testReport: (projectPath: RelativePath) =>
    _path('data', 'test-reports', `${_slugify(projectPath)}.json`),
} as const;

function _path(...segments: string[]): RelativePath {
  return relativePath(join(HANDOFF_DIRECTORY, ...segments));
}

function _slugify(projectPath: RelativePath): string {
  return projectPath === '.' ? 'root' : projectPath.replaceAll('/', '__');
}
