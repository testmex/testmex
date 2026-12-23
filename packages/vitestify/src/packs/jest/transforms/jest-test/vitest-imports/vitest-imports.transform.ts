import { defineFileTransform } from '../../../../../core/domain/define-file-transform';
import { langFromPath } from '../../../../../infra/ast/ast-utils';
import { SgEditor } from '../../../../../infra/ast/sg-editor';
import { ensureVitestSymbol } from '../../../../../infra/ast/vitest-ast-utils';
import { findingTypes } from '../../../identifiers';
import { isTransformable } from '../../../jest-core';
import { JEST_GLOBALS } from './jest-globals';

/**
 * These need a `ProxyZone`, which `@analogjs/vitest-angular/setup-zone` only adds
 * to global test functions.
 */
const PROXY_ZONE_PATTERN = /\b(?:fakeAsync|waitForAsync)\b/;

export const vitestImportsTransform = defineFileTransform({
  name: 'vitest-imports',
  fileTags: (tags) => isTransformable(tags),
  findingType: findingTypes.vitestImportsNeeded,
  apply: (content, { path }) => {
    const editor = new SgEditor(content, langFromPath(path));

    const symbols = PROXY_ZONE_PATTERN.test(content)
      ? (['expect'] as const)
      : JEST_GLOBALS;

    for (const identifierUsage of symbols
      .map((jestGlobal) => editor.root.find(jestGlobal))
      .filter((node) => node != null)) {
      const jestIdentifierText =
        identifierUsage.text() as (typeof JEST_GLOBALS)[number];
      ensureVitestSymbol({ editor, symbol: jestIdentifierText });
    }

    return editor.commit();
  },
});
