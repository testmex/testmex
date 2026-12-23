import { defineFileTransform } from '../../../../../core/domain/define-file-transform';
import { langFromPath } from '../../../../../infra/ast/ast-utils';
import { SgEditor } from '../../../../../infra/ast/sg-editor';
import { ensureVitestSymbol } from '../../../../../infra/ast/vitest-ast-utils';
import { findingTypes } from '../../../identifiers';
import { isTransformable } from '../../../jest-core';

const apiNamesRecord: Record<string, string> = {
  deepUnmock: 'unmock',
};

export const jestViTransform = defineFileTransform({
  name: 'jest-vi',
  fileTags: (tags) => isTransformable(tags),
  findingType: findingTypes.jestSymbol,
  apply: (content, { path }) => {
    const editor = new SgEditor(content, langFromPath(path));
    for (const call of editor.root.findAll('jest.$METHOD')) {
      const method = call.getMatch('METHOD')?.text();
      if (method == null) {
        continue;
      }

      const vi = ensureVitestSymbol({ editor, symbol: 'vi' });
      const viMethod = apiNamesRecord[method] ?? method;
      editor.replaceNode(call, `${vi}.${viMethod}`);
    }

    return editor.commit();
  },
});
