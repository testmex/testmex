import type { SgNode } from '@ast-grep/napi';
import { defineLocatedHeuristic } from '../../core/define-located-heuristic';
import { findingTypes } from '../identifiers';
import { findCalls, isComponentTestFile } from '../utils';

const DOM_MATCHERS = [
  'toBeChecked',
  'toBeDisabled',
  'toBeEmptyDOMElement',
  'toBeEnabled',
  'toBeInTheDocument',
  'toBeInvalid',
  'toBePartiallyChecked',
  'toBeRequired',
  'toBeValid',
  'toBeVisible',
  'toContainElement',
  'toContainHTML',
  'toHaveAccessibleDescription',
  'toHaveAccessibleErrorMessage',
  'toHaveAccessibleName',
  'toHaveAttribute',
  'toHaveClass',
  'toHaveDisplayValue',
  'toHaveFocus',
  'toHaveFormValues',
  'toHaveRole',
  'toHaveStyle',
  'toHaveTextContent',
  'toHaveValue',
];
const DOM_READ_PATTERN =
  /\b(?:get|query|find)(?:All)?By[A-Z]\w*\(|\.querySelector(?:All)?\(|\.(?:textContent|innerHTML)\b/;
const RETRY_FUNCTIONS = ['waitFor', 'waitForElementToBeRemoved'];
const RETRY_QUERY_PATTERN = /^find(?:All)?By[A-Z]/;

export const browserModeAssertionsHeuristic = defineLocatedHeuristic({
  name: 'browser-mode-assertions',
  findingType: findingTypes.browserModeAssertions,
  predicate: isComponentTestFile,
  inspect: ({ root }) =>
    findCalls(root).flatMap(({ call, name, object }) => {
      if (object === undefined && RETRY_FUNCTIONS.includes(name)) {
        return [{ node: call, message: name }];
      }

      if (RETRY_QUERY_PATTERN.test(name)) {
        return [{ node: call, message: name }];
      }

      if (object !== undefined || name !== 'expect') {
        return [];
      }

      const matcher = _findMatcher(call);
      const isAssertingDom =
        DOM_MATCHERS.includes(matcher) ||
        (DOM_READ_PATTERN.test(call.field('arguments')?.text() ?? '') &&
          !matcher.endsWith('Snapshot'));

      return isAssertingDom
        ? [{ node: call, message: `expect(…).${matcher}` }]
        : [];
    }),
});

/** `expect(a).not.toBe(b)` → `toBe` */
function _findMatcher(expectCall: SgNode): string {
  let matcher = '';
  let current = expectCall.parent();

  while (current?.kind() === 'member_expression') {
    matcher = current.field('property')?.text() ?? '';
    current = current.parent();
  }

  return matcher;
}
