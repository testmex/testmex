import { defineFileTransform } from '../../../../../core/domain/define-file-transform';
import { langFromPath } from '../../../../../infra/ast/ast-utils';
import { SgEditor } from '../../../../../infra/ast/sg-editor';
import { ensureVitestTypeSymbol } from '../../../../../infra/ast/vitest-ast-utils';
import { findingTypes } from '../../../identifiers';
import { isTransformable } from '../../../jest-core';

const jestTypeReplacements = {
  MockedFunction: 'MockedFunction',
  MockedFn: 'MockedFunction',
  Mock: 'Mock',
} as const;

/** `jest.fn<Result, Args>()`, while Vitest takes the type of the function. */
const MOCKS_WITH_TWO_TYPES = ['jest.fn', 'jest.Mock'];

export const jestTypesTransform = defineFileTransform({
  name: 'jest-types',
  fileTags: (tags) => isTransformable(tags),
  findingType: findingTypes.jestSymbol,
  apply: (content, { path }) => {
    const editor = new SgEditor(content, langFromPath(path));

    for (const node of editor.root.findAll({
      rule: { kind: 'nested_type_identifier' },
    })) {
      const namespace = node.field('module')?.text();
      const jestTypeName = node.field('name')?.text();
      if (
        namespace !== 'jest' ||
        jestTypeName == null ||
        !(jestTypeName in jestTypeReplacements)
      ) {
        continue;
      }

      const replacement =
        jestTypeReplacements[jestTypeName as keyof typeof jestTypeReplacements];

      editor.replaceNode(
        node,
        ensureVitestTypeSymbol({ editor, symbol: replacement }),
      );
    }

    for (const node of editor.root.findAll({
      rule: { kind: 'type_arguments' },
    })) {
      const [result, args, ...others] = node
        .children()
        .filter((child) => child.isNamed())
        .map((child) => child.text());
      const isMock = MOCKS_WITH_TWO_TYPES.includes(
        node.parent()?.child(0)?.text() ?? '',
      );
      if (isMock && args !== undefined && others.length === 0) {
        editor.replaceNode(node, `<(...args: ${args}) => ${result}>`);
      }
    }

    return editor.commit();
  },
});
