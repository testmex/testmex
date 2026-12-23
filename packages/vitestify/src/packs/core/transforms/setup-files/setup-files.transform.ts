import { SgNode } from '@ast-grep/napi';
import { defineTransform } from '../../../../core/models/transform';
import { SgEditor } from '../../../../infra/ast/sg-editor';
import { fileTags } from '../../identifiers';
import { vitestSetupFilePath as toVitestSetupFilePath } from '../../utils';

const JEST_DOM_MODULE = '@testing-library/jest-dom';
const JEST_PRESET_ANGULAR_MODULE_PREFIX = 'jest-preset-angular';

export const setupFilesTransform = defineTransform({
  name: 'setup-files',
  apply: async ({ workspace, progressStep }) => {
    let transformedCount = 0;

    for (const file of workspace.files) {
      if (!_isJestSetupFile(file.tags)) {
        continue;
      }

      const vitestPath = toVitestSetupFilePath(file.path);
      const existingClone = await workspace.tree.maybeReadFile(vitestPath);

      if (existingClone != null) {
        continue;
      }

      const content = await workspace.tree.maybeReadFile(file.path);

      if (content == null) {
        continue;
      }

      workspace.tree.write(vitestPath, _transformSetupFileContent(content));
      workspace.tag(vitestPath, fileTags.code);
      /* Next transforms must apply to the clone as they do to the original. */
      workspace.addFindings(vitestPath, file.findings);
      transformedCount++;
    }

    progressStep.setTransformedFileCount(transformedCount);
  },
});

function _transformSetupFileContent(content: string): string {
  const editor = new SgEditor(content);
  const importedSymbols = _removeJestPresetAngularImports(editor);
  _removeJestDomImport(editor);

  for (const symbol of importedSymbols) {
    for (const call of editor.root.findAll(`${symbol}($$$ARGS)`)) {
      const parent = call.parent();
      const node = parent?.kind() === 'expression_statement' ? parent : call;
      editor.replaceNode(node, '');
    }
  }

  return editor.commit();
}

function _removeJestPresetAngularImports(editor: SgEditor): Set<string> {
  const importedSymbols = new Set<string>();

  for (const imp of editor.root.findAll('import { $$$NAMES } from $SOURCE')) {
    if (!_isJestPresetAngularModule(imp)) {
      continue;
    }

    for (const specifier of imp.findAll({
      rule: { kind: 'import_specifier' },
    })) {
      const localName = specifier.text().trim().replace(/,$/, '');
      if (localName != null) {
        importedSymbols.add(localName);
      }
    }

    editor.replaceNode(imp, '');
  }

  return importedSymbols;
}

/**
 * This entry point requires a global `expect`. The generated Vitest config
 * loads `@testing-library/jest-dom/vitest` instead.
 */
function _removeJestDomImport(editor: SgEditor): void {
  for (const imp of editor.root.findAll('import $SOURCE')) {
    if (_getImportSource(imp) === JEST_DOM_MODULE) {
      editor.replaceNode(imp, '');
    }
  }
}

function _isJestPresetAngularModule(imp: SgNode): boolean {
  const source = _getImportSource(imp);

  return (
    source != null &&
    (source === JEST_PRESET_ANGULAR_MODULE_PREFIX ||
      source.startsWith(`${JEST_PRESET_ANGULAR_MODULE_PREFIX}/`))
  );
}

function _getImportSource(imp: SgNode): string | undefined {
  return imp
    .getMatch('SOURCE')
    ?.find({ rule: { kind: 'string_fragment' } })
    ?.text();
}

function _isJestSetupFile(tags: readonly string[]): boolean {
  return tags.includes(fileTags.jestSetup);
}
