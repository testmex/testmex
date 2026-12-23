import { defineLocatedHeuristic } from '../../core/define-located-heuristic';
import { findingTypes } from '../identifiers';
import { findCalls, findImports, isComponentTestFile } from '../utils';

const SYNTHETIC_EVENT_METHODS = ['dispatchEvent', 'triggerEventHandler'];

export const browserModeActionsHeuristic = defineLocatedHeuristic({
  name: 'browser-mode-actions',
  findingType: findingTypes.browserModeActions,
  predicate: isComponentTestFile,
  inspect: ({ root }) => [
    ...findImports(root)
      .filter(({ source }) => source === '@testing-library/user-event')
      .map(({ node, source }) => ({ node, message: `import from ${source}` })),
    ...findCalls(root).flatMap(({ call, callee, name, object }) => {
      const isSyntheticEvent =
        name === 'fireEvent' ||
        object === 'fireEvent' ||
        (object !== undefined && SYNTHETIC_EVENT_METHODS.includes(name));
      if (isSyntheticEvent) {
        return [
          {
            node: callee,
            message: object === 'fireEvent' ? callee.text() : name,
          },
        ];
      }

      /* Either `HTMLElement.click()` or a locator action that is not awaited. */
      const isFloatingClick =
        object !== undefined &&
        name === 'click' &&
        call.field('arguments')?.text() === '()' &&
        call.parent()?.kind() === 'expression_statement';
      return isFloatingClick
        ? [{ node: callee, message: 'click() that is not awaited' }]
        : [];
    }),
  ],
});
