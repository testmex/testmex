import { defineFileTransform } from '../../../../../core/domain/define-file-transform';
import { langFromPath } from '../../../../../infra/ast/ast-utils';
import { SgEditor } from '../../../../../infra/ast/sg-editor';
import { isTransformable } from '../../../jest-core';

const EACH_CALLEE_PATTERN =
  /^(?:describe|fdescribe|xdescribe|it|fit|xit|test|xtest)(?:\.\w+)*\.each$/;

/**
 * Replaces `%p` with `%j` in the titles of parameterized tests.
 *
 * Vitest does not support `%p`, so all the cases end up with the same title.
 */
export const jestEachTitleTransform = defineFileTransform({
  name: 'jest-each-title',
  fileTags: (tags) => isTransformable(tags),
  apply: (content, { path }) => {
    /* Parsing all the code of a large workspace takes minutes. */
    if (!content.includes('%p')) {
      return content;
    }

    const editor = new SgEditor(content, langFromPath(path));

    for (const call of editor.root.findAll({
      rule: { kind: 'call_expression' },
    })) {
      /* `it.each(table)('title', …)`: the callee is a call itself. */
      const each = call.field('function')?.field('function');
      if (each == null || !EACH_CALLEE_PATTERN.test(each.text())) {
        continue;
      }

      const title = call
        .field('arguments')
        ?.children()
        .find((child) => child.isNamed());
      if (
        title != null &&
        ['string', 'template_string'].includes(String(title.kind())) &&
        title.text().includes('%p')
      ) {
        editor.replaceNode(title, _replacePlaceholders(title.text()));
      }
    }

    return editor.commit();
  },
});

/** `%%p` is an escaped `%` followed by a `p`. */
function _replacePlaceholders(title: string): string {
  return title.replace(/%%|%p/g, (match) => (match === '%p' ? '%j' : match));
}
