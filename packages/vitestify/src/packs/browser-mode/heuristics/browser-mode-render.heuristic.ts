import { defineLocatedHeuristic } from '../../core/define-located-heuristic';
import { findingTypes } from '../identifiers';
import { findCalls, findImports, isComponentTestFile } from '../utils';

/* `jest-dom` and `user-event` are not about rendering. */
const RENDERER_PATTERN =
  /^@testing-library\/(?:angular|dom|preact|react|svelte|vue)(?:\/|$)/;

export const browserModeRenderHeuristic = defineLocatedHeuristic({
  name: 'browser-mode-render',
  findingType: findingTypes.browserModeRender,
  predicate: isComponentTestFile,
  inspect: ({ root }) => [
    ...findImports(root)
      .filter(({ source }) => RENDERER_PATTERN.test(source))
      .map(({ node, source }) => ({ node, message: `import from ${source}` })),
    ...findCalls(root)
      .filter(
        ({ name, object }) =>
          object === 'TestBed' && name === 'createComponent',
      )
      .map(({ call }) => ({ node: call, message: 'TestBed.createComponent' })),
  ],
});
