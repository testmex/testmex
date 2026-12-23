import type { SgNode } from '@ast-grep/napi';
import type { StaticTest } from '../../core/models/test-baseline';
import { normalizeTestName } from '../../core/models/test-report';
import { langFromPath } from './ast-utils';
import { SgEditor } from './sg-editor';

const SUITE_FUNCTIONS = ['describe', 'fdescribe', 'xdescribe'];
const TEST_FUNCTIONS = ['it', 'test', 'fit', 'xit', 'xtest'];
const PARAMETERIZERS = ['each', 'for'];
const EXPECT_VARIANTS = ['element', 'poll', 'soft'];

/**
 * Lists the tests declared in a file with the number of assertions they make.
 *
 * This is an approximation: assertions made by imported helpers are not
 * counted. It is used to compare a test with itself, not as an absolute count.
 */
export function findStaticTests(args: {
  content: string;
  path: string;
}): StaticTest[] {
  const { root } = new SgEditor(args.content, langFromPath(args.path));
  const localCallables = _findLocalCallables(root);

  return _findTests(root).map(({ body, titles }) => ({
    name: normalizeTestName(titles.map(({ text }) => text).join(' ')),
    dynamicNamePattern: titles.some(({ isDynamic }) => isDynamic)
      ? `^${titles.map(({ pattern }) => pattern).join('\\s+')}$`
      : null,
    actCount:
      body == null
        ? 0
        : _countCalls({ node: body, localCallables, isCounted: _isAct }),
    assertionCount:
      body == null
        ? 0
        : _countCalls({ node: body, localCallables, isCounted: _isAssertion }),
  }));
}

/** Lists the titles of the suites and the test, for each test of a file. */
export function findTestTitles(args: {
  content: string;
  path: string;
}): TestTitle[][] {
  const { root } = new SgEditor(args.content, langFromPath(args.path));
  return _findTests(root).map(({ titles }) => titles);
}

export interface TestTitle {
  text: string;
  /** Regular expression matching what the runner can turn the title into. */
  pattern: string;
  isDynamic: boolean;
}

function _findTests(
  root: SgNode,
): Array<{ body: SgNode | null; titles: TestTitle[] }> {
  return root.findAll({ rule: { kind: 'call_expression' } }).flatMap((call) => {
    const declaration = _parseDeclaration(call);
    if (declaration == null || declaration.isSuite) {
      return [];
    }

    const suites = call
      .ancestors()
      .reverse()
      .filter((ancestor) => ancestor.kind() === 'call_expression')
      .map((ancestor) => _parseDeclaration(ancestor))
      .filter((ancestor) => ancestor != null)
      .filter((ancestor) => ancestor.isSuite);

    return [
      {
        body: call.field('arguments'),
        titles: [...suites, declaration].map(({ title }) => title),
      },
    ];
  });
}

interface Declaration {
  isSuite: boolean;
  title: TestTitle;
}

function _parseDeclaration(call: SgNode): Declaration | null {
  const callee = call.field('function');
  if (callee == null) {
    return null;
  }

  /* `it.each(table)` declares nothing. `it.each(table)('title', …)` does. */
  if (
    callee.kind() === 'member_expression' &&
    PARAMETERIZERS.includes(callee.field('property')?.text() ?? '')
  ) {
    return null;
  }

  const chain = _parseCalleeChain(callee);
  if (chain == null) {
    return null;
  }

  const isSuite = SUITE_FUNCTIONS.includes(chain.root);
  if (!isSuite && !TEST_FUNCTIONS.includes(chain.root)) {
    return null;
  }

  const titleNode = call
    .field('arguments')
    ?.children()
    .find((child) => child.isNamed() && child.kind() !== 'comment');
  if (titleNode == null) {
    return null;
  }

  return {
    isSuite,
    title: _parseTitle({
      node: titleNode,
      isParameterized: chain.properties.some((property) =>
        PARAMETERIZERS.includes(property),
      ),
    }),
  };
}

/**
 * @example
 * `it.only.each([1, 2])` → `{ root: 'it', properties: ['only', 'each'] }`
 */
function _parseCalleeChain(
  callee: SgNode,
): { root: string; properties: string[] } | null {
  switch (callee.kind()) {
    case 'identifier':
      return { root: callee.text(), properties: [] };
    case 'call_expression': {
      const inner = callee.field('function');
      return inner && _parseCalleeChain(inner);
    }
    case 'member_expression': {
      const object = callee.field('object');
      const chain = object && _parseCalleeChain(object);
      const property = callee.field('property')?.text();
      return chain == null || property == null
        ? null
        : { ...chain, properties: [...chain.properties, property] };
    }
    default:
      return null;
  }
}

function _parseTitle({
  node,
  isParameterized,
}: {
  node: SgNode;
  isParameterized: boolean;
}): TestTitle {
  if (node.kind() !== 'string' && node.kind() !== 'template_string') {
    /* e.g. `describe(MyClass, …)` or `it(title, …)`. */
    return { text: node.text(), pattern: '[\\s\\S]*', isDynamic: true };
  }

  const text = _unescape(node.text().slice(1, -1));
  const isTemplate =
    node.kind() === 'template_string' &&
    node.has({ rule: { kind: 'template_substitution' } });

  /* Split on what is replaced at runtime. The rest has to match literally. */
  const placeholders = [
    ...(isTemplate ? ['\\$\\{[^}]*\\}'] : []),
    ...(isParameterized ? ['%[a-zA-Z#$%]', '\\$#', '\\$[\\w.]+'] : []),
  ];
  if (placeholders.length === 0) {
    return { text, pattern: _toPattern(text), isDynamic: false };
  }

  return {
    text,
    pattern: text
      .split(new RegExp(placeholders.join('|')))
      .map(_toPattern)
      .join('[\\s\\S]*'),
    isDynamic: true,
  };
}

function _toPattern(text: string): string {
  return text
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s*');
}

function _unescape(text: string): string {
  return text.replace(/\\(['"`\\$])/g, '$1');
}

/**
 * Counts distinct calls reachable from a node, following local helpers.
 */
function _countCalls({
  isCounted,
  node,
  localCallables,
}: {
  isCounted: (call: SgNode) => boolean;
  node: SgNode;
  localCallables: ReadonlyMap<string, SgNode>;
}): number {
  const countedCalls = new Set<number>();
  const visited = new Set<number>();
  const queue = [node];

  for (const current of queue) {
    if (visited.has(current.id())) {
      continue;
    }
    visited.add(current.id());

    for (const call of current.findAll({ rule: { kind: 'call_expression' } })) {
      if (isCounted(call)) {
        countedCalls.add(call.id());
        continue;
      }

      const callee = call.field('function');
      const calleeName =
        callee?.kind() === 'member_expression'
          ? callee.field('property')?.text()
          : callee?.text();
      const callable =
        calleeName === undefined ? undefined : localCallables.get(calleeName);

      if (callable != null) {
        queue.push(callable);
      }
    }
  }

  return countedCalls.size;
}

function _isAct(call: SgNode): boolean {
  const callee = call.field('function');
  return (
    (callee?.kind() === 'member_expression'
      ? callee.field('property')
      : callee
    )?.text() === 'act'
  );
}

function _isAssertion(call: SgNode): boolean {
  const callee = call.field('function');

  if (callee?.kind() === 'member_expression') {
    return (
      callee.field('object')?.text() === 'expect' &&
      EXPECT_VARIANTS.includes(callee.field('property')?.text() ?? '')
    );
  }

  return callee?.text() === 'expect';
}

function _findLocalCallables(root: SgNode): Map<string, SgNode> {
  const callables = new Map<string, SgNode>();

  for (const node of root.findAll({
    rule: {
      any: [
        { kind: 'function_declaration' },
        { kind: 'method_definition' },
        { kind: 'variable_declarator' },
        { kind: 'pair' },
      ],
    },
  })) {
    const name = (node.field('name') ?? node.field('key'))?.text();
    const value = node.field('value');
    const isCallable =
      node.field('body') != null ||
      value?.kind() === 'arrow_function' ||
      value?.kind() === 'function_expression';

    if (name !== undefined && isCallable) {
      callables.set(name, node);
    }
  }

  return callables;
}
