import type { SgNode } from '@ast-grep/napi';
import { defineLocatedHeuristic } from '../../core/define-located-heuristic';
import { findingTypes } from '../identifiers';
import { findCalls, findImports, isComponentTestFile } from '../utils';

const DEBUG_ELEMENT_QUERIES = ['query', 'queryAll'];
const DOM_QUERIES = ['querySelector', 'querySelectorAll'];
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
    ...findCalls(root).flatMap(({ call, name, object }) => {
      if (object === 'TestBed' && name === 'createComponent') {
        return [{ node: call, message: 'TestBed.createComponent' }];
      }

      return _isDomQuery({ name, object }) && !_isTurnedIntoLocator(call)
        ? [{ node: call, message: name }]
        : [];
    }),
  ],
});

function _isDomQuery({
  name,
  object,
}: {
  name: string;
  object?: string;
}): boolean {
  return (
    DOM_QUERIES.includes(name) ||
    (DEBUG_ELEMENT_QUERIES.includes(name) &&
      /debugElement$/i.test(object ?? ''))
  );
}

/** `page.elementLocator(container.querySelector('a'))` is what recipes suggest as a last resort. */
function _isTurnedIntoLocator(call: SgNode): boolean {
  return call
    .ancestors()
    .some(
      (node) =>
        node.kind() === 'call_expression' &&
        node.field('function')?.text().endsWith('elementLocator') === true,
    );
}
