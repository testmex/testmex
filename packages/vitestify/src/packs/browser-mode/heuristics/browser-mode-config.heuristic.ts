import { basename } from 'node:path/posix';
import { defineLocatedHeuristic } from '../../core/define-located-heuristic';
import { fileTags } from '../../core/identifiers';
import { findingTypes } from '../identifiers';

const DOM_EMULATORS = ['jsdom', 'happy-dom'];

export const browserModeConfigHeuristic = defineLocatedHeuristic({
  name: 'browser-mode-config',
  findingType: findingTypes.browserModeConfig,
  predicate: ({ file }) =>
    file.tags.includes(fileTags.vitestConfig) &&
    basename(file.path).startsWith('vitest.config.'),
  inspect: ({ root }) => [
    ...root
      .findAll({ rule: { kind: 'pair' } })
      .filter(
        (pair) =>
          pair.field('key')?.text() === 'environment' &&
          DOM_EMULATORS.includes(
            pair.field('value')?.text().slice(1, -1) ?? '',
          ),
      )
      .map((node) => ({ node, message: `emulated DOM: ${node.text()}` })),
    ...root
      .findAll({ rule: { kind: 'string_fragment' } })
      .filter((node) => node.text().startsWith('@testing-library/'))
      .map((node) => ({ node, message: node.text() })),
  ],
});
