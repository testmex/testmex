import type { SgNode } from '@ast-grep/napi';
import { defineFileTransform } from '../../../../../core/domain/define-file-transform';
import { langFromPath } from '../../../../../infra/ast/ast-utils';
import { SgEditor } from '../../../../../infra/ast/sg-editor';
import { isTransformable } from '../../../jest-core';

const FUNCTIONS_WITH_DONE = [
  'afterAll',
  'afterEach',
  'beforeAll',
  'beforeEach',
  'fit',
  'it',
  'test',
  'xit',
  'xtest',
];
const FUNCTION_WITH_DONE_PATTERN = new RegExp(
  `\\b(?:${FUNCTIONS_WITH_DONE.join('|')})(?:\\.\\w+)*\\s*\\(`,
);
const VITEST_IMPORT_PATTERN = /from\s+['"]vitest['"]/;

/**
 * Replaces the `done` callback with a promise.
 *
 * Vitest does not wait for `done`: the test passes as soon as its function
 * returns, without running the assertions that come later.
 */
export const jestDoneTransform = defineFileTransform({
  name: 'jest-done',
  fileTags: (tags) => isTransformable(tags),
  apply: (content, { path }) => {
    /* In Vitest, the first parameter is the test context. */
    if (VITEST_IMPORT_PATTERN.test(content)) {
      return content;
    }

    /* Parsing all the code of a large workspace takes minutes. */
    if (!FUNCTION_WITH_DONE_PATTERN.test(content)) {
      return content;
    }

    const editor = new SgEditor(content, langFromPath(path));

    for (const call of editor.root.findAll({
      rule: { kind: 'call_expression' },
    })) {
      const callback = _findCallback(call);
      const doneName = callback && _findDoneName(callback);
      const body = callback?.field('body');
      if (callback == null || doneName == null || body == null) {
        continue;
      }

      editor.replaceNode(
        callback,
        _wrapInPromise({ body, doneName, indentation: _indentationOf(call) }),
      );
    }

    return editor.commit();
  },
});

function _findCallback(call: SgNode): SgNode | undefined {
  /* `it('…')`, `it.only('…')`, but not `it.each(…)('…')`. */
  const callee = call.field('function');
  const name =
    callee?.kind() === 'member_expression' ? callee.field('object') : callee;
  if (name == null || !FUNCTIONS_WITH_DONE.includes(name.text())) {
    return undefined;
  }

  return call
    .field('arguments')
    ?.children()
    .find((child) =>
      ['arrow_function', 'function_expression'].includes(String(child.kind())),
    );
}

function _findDoneName(callback: SgNode): string | null {
  /* `done => {…}` */
  const singleParameter = callback.field('parameter');
  if (singleParameter != null) {
    return singleParameter.text();
  }

  /* `(done) => {…}` or `(done: jest.DoneCallback) => {…}` */
  const pattern = callback
    .field('parameters')
    ?.children()
    .find((child) => child.isNamed())
    ?.field('pattern');
  return pattern?.kind() === 'identifier' ? pattern.text() : null;
}

function _wrapInPromise({
  body,
  doneName,
  indentation,
}: {
  body: SgNode;
  doneName: string;
  indentation: string;
}): string {
  const statements =
    body.kind() === 'statement_block'
      ? body.text().slice(1, -1).replace(/^\n/, '').trimEnd()
      : `${indentation}  ${body.text()};`;

  return `\
() => new Promise<void>((resolve, reject) => {
${indentation}  const ${doneName} = (error?: unknown) => (error ? reject(error) : resolve());
${statements}
${indentation}})`;
}

function _indentationOf(node: SgNode): string {
  const { column, index } = node.range().start;
  const line = node
    .getRoot()
    .root()
    .text()
    .slice(index - column, index);
  return /^\s*/.exec(line)?.[0] ?? '';
}
