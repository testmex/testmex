import { defineLocatedHeuristic } from '../../core/define-located-heuristic';
import { findingTypes } from '../identifiers';
import { findCalls, findImports, isComponentTestFile } from '../utils';

export const browserModeMocksHeuristic = defineLocatedHeuristic({
  name: 'browser-mode-mocks',
  findingType: findingTypes.browserModeMocks,
  predicate: isComponentTestFile,
  inspect: ({ root }) => {
    const namespaces = findImports(root)
      .map(({ node }) =>
        node
          .find({ rule: { kind: 'namespace_import' } })
          ?.find({ rule: { kind: 'identifier' } })
          ?.text(),
      )
      .filter((name) => name != null);

    return findCalls(root)
      .filter(({ call, name }) => {
        const target = call
          .field('arguments')
          ?.children()
          .find((child) => child.isNamed())
          ?.text();
        return (
          name === 'spyOn' &&
          target !== undefined &&
          namespaces.includes(target)
        );
      })
      .map(({ call }) => ({
        node: call,
        message: 'spyOn a module namespace, which is sealed in a browser',
      }));
  },
});
