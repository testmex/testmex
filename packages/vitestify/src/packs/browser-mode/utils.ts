import type { SgNode } from '@ast-grep/napi';
import type { FileInfo } from '../../core/domain/workspace';
import type { SgRootNode } from '../../infra/ast/sg-editor';
import { fileTags } from '../core/identifiers';

const COMPONENT_TEST_PATTERN =
  /['"](?:@testing-library\/|vitest-browser-|vitest\/browser|@angular\/core\/testing|@vitest\/browser)/;

/**
 * Files that test components, including the helpers that tests delegate to
 * (e.g. drivers). Production code never matches as it does not import any
 * testing library.
 */
export function isComponentTestFile({
  file,
  content,
}: {
  file: FileInfo;
  content: string;
}): boolean {
  return (
    (file.tags.includes(fileTags.test) || file.tags.includes(fileTags.code)) &&
    !file.tags.includes(fileTags.jestSetup) &&
    COMPONENT_TEST_PATTERN.test(content)
  );
}

export function findCalls(
  root: SgRootNode,
): Array<{ call: SgNode; callee: SgNode; object?: string; name: string }> {
  return root.findAll({ rule: { kind: 'call_expression' } }).flatMap((call) => {
    const callee = call.field('function');
    switch (callee?.kind()) {
      case 'identifier':
        return [{ call, callee, name: callee.text() }];
      case 'member_expression':
        return [
          {
            call,
            callee,
            object: callee.field('object')?.text(),
            name: callee.field('property')?.text() ?? '',
          },
        ];
      default:
        return [];
    }
  });
}

export function findImports(
  root: SgRootNode,
): Array<{ node: SgNode; source: string }> {
  return root.findAll({ rule: { kind: 'import_statement' } }).map((node) => ({
    node,
    source: node.field('source')?.text().slice(1, -1) ?? '',
  }));
}
