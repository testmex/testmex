import type { SgNode } from '@ast-grep/napi';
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

const BLOCKS = ['program', 'statement_block'];
const FUNCTIONS = [
  'arrow_function',
  'function_declaration',
  'function_expression',
  'method_definition',
];
const DECLARATIONS = [
  { kind: 'arrow_function', field: 'parameter' },
  { kind: 'required_parameter', field: 'pattern', scopeKinds: FUNCTIONS },
  { kind: 'optional_parameter', field: 'pattern', scopeKinds: FUNCTIONS },
  { kind: 'variable_declarator', field: 'name', scopeKinds: BLOCKS },
  { kind: 'function_declaration', field: 'name', scopeKinds: BLOCKS },
];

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
      .filter((jestGlobal) => !_isImportedFromAnotherModule(editor, jestGlobal))
      .map((jestGlobal) => _findGlobalUsage(editor, jestGlobal))
      .filter((node) => node != null)) {
      const jestIdentifierText =
        identifierUsage.text() as (typeof JEST_GLOBALS)[number];
      ensureVitestSymbol({ editor, symbol: jestIdentifierText });
    }

    return editor.commit();
  },
});

/** e.g. `import { expect, test } from '@playwright/test'`. */
function _isImportedFromAnotherModule(
  editor: SgEditor,
  symbol: string,
): boolean {
  return editor.root
    .findAll({ rule: { kind: 'import_specifier' } })
    .filter(
      (specifier) =>
        (specifier.field('alias') ?? specifier.field('name'))?.text() ===
        symbol,
    )
    .some((specifier) => {
      const source = specifier
        .ancestors()
        .find((node) => node.kind() === 'import_statement')
        ?.field('source')
        ?.text()
        .slice(1, -1);
      return source !== 'vitest';
    });
}

/** Ignores local variables and parameters that are named like a global. */
function _findGlobalUsage(
  editor: SgEditor,
  symbol: string,
): SgNode | undefined {
  const localScopes = _findLocalScopes(editor, symbol);
  return editor.root
    .findAll(symbol)
    .find((node) => !localScopes.some((scope) => _contains(scope, node)));
}

function _findLocalScopes(editor: SgEditor, symbol: string): SgNode[] {
  return DECLARATIONS.flatMap(({ kind, field, scopeKinds }) =>
    editor.root
      .findAll({ rule: { kind } })
      .filter((node) => node.field(field)?.text() === symbol)
      .map((node) =>
        scopeKinds === undefined
          ? node
          : node
              .ancestors()
              .find((ancestor) => scopeKinds.includes(String(ancestor.kind()))),
      )
      .filter((scope) => scope != null),
  );
}

function _contains(scope: SgNode, node: SgNode): boolean {
  const { start, end } = scope.range();
  const { index } = node.range().start;
  return start.index <= index && index < end.index;
}
