import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const VITESTIFY = join(import.meta.dirname, '../packages/vitestify');
const RECIPES = [
  ['Failures after the migration', 'packs/jest/rolled-back.recipe.md'],
  [
    'Failures after the migration, with Angular',
    'packs/jest/rolled-back-angular.recipe.md',
  ],
  ...[
    'config',
    'render',
    'render-react',
    'render-angular',
    'actions',
    'assertions',
    'mocks',
  ].map((name) => [
    `Browser mode: ${name}`,
    `packs/browser-mode/recipes/browser-mode-${name}.md`,
  ]),
  ['Browser mode: fake timers', 'packs/browser-mode/recipes/fake-timers.md'],
];

/** The instructions, with all the recipes of vitestify. */
export function createInstructions() {
  const instructions = readFileSync(
    join(import.meta.dirname, 'instructions.md'),
    'utf8',
  );
  const recipes = RECIPES.map(([title, path]) => {
    const recipe = readFileSync(join(VITESTIFY, 'src', path), 'utf8');
    /* All recipes are in the same file, so links would be broken. */
    return `## ${title}\n${recipe.replace(/^# .*\n/, '').replace(/\[([^\]]+)\]\(\.\/[^)]+\)/g, '$1')}`;
  });
  /* This is about files that vitestify rolled back. */
  recipes[0] = recipes[0].replace(
    /\nThese tests fail[\s\S]*?(?=Symptoms)/,
    '\n',
  );
  return [instructions, ...recipes].join('\n');
}
