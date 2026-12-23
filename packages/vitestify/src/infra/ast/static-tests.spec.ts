import { describe, expect, it } from 'vitest';
import { findStaticTests } from './static-tests';

describe(findStaticTests, () => {
  it('names tests after their suites', () => {
    expect(
      _find(`
describe('cart', () => {
  describe("when empty", () => {
    it('is free', () => { expect(price()).toBe(0); });
  });
});`),
    ).toEqual([
      {
        name: 'cart when empty is free',
        dynamicNamePattern: null,
        actCount: 0,
        assertionCount: 1,
      },
    ]);
  });

  it('does not count the table of a parameterized test as a test', () => {
    const tests = _find(
      `it.each([[1, 2]])('adds %i to %i', (a, b) => { expect(a).toBe(b); });`,
    );

    expect.soft(tests).toHaveLength(1);
    expect
      .soft('adds 1 to 2')
      .toMatch(new RegExp(tests[0].dynamicNamePattern ?? 'nope'));
    expect
      .soft('removes 1 to 2')
      .not.toMatch(new RegExp(tests[0].dynamicNamePattern ?? ''));
  });

  it('matches names of tagged template tables', () => {
    const tests = _find(
      "it.each`\na | b\n${1} | ${2}\n`('$a.value is $b', () => {});",
    );

    expect('1 is {"b": 2}').toMatch(
      new RegExp(tests[0].dynamicNamePattern ?? 'nope'),
    );
  });

  it('matches names of tests generated in a loop', () => {
    const tests = _find(
      'for (const role of ROLES) { it(`allows ${role} (admin)`, () => {}); }',
    );

    expect('allows notary (admin)').toMatch(
      new RegExp(tests[0].dynamicNamePattern ?? 'nope'),
    );
  });

  it('lists focused and skipped tests', () => {
    expect(
      _find(
        `it.skip('a', () => {}); xit('b', () => {}); it.todo('c'); fit('d', () => {});`,
      ).map(({ name }) => name),
    ).toEqual(['a', 'b', 'c', 'd']);
  });

  it('counts retried and soft assertions', () => {
    expect(
      _find(`
it('a', async () => {
  await expect.element(title).toBeVisible();
  expect.soft(1).toBe(1);
  await expect.poll(() => 1).toBe(1);
  expect(value).toEqual(expect.objectContaining({ a: expect.any(String) }));
  expect.hasAssertions();
});`)[0].assertionCount,
    ).toBe(4);
  });

  it('counts assertions of local helpers', () => {
    expect(
      _find(`
it('a', () => {
  const { expectOpen } = setUp();
  expectOpen();
  assertTitle('a');
});
function assertTitle(title: string) { expect(document.title).toBe(title); }
function setUp() {
  return { expectOpen: () => { expect(isOpen()).toBe(true); expect(1).toBe(1); } };
}`)[0].assertionCount,
    ).toBe(3);
  });

  it('counts `act` calls, including the ones of local helpers', () => {
    expect(
      _find(`
it('a', async () => {
  act(() => notify());
  await result.act(() => notify());
  advance();
});
function advance() { act(() => vi.advanceTimersByTime(1)); }`)[0].actCount,
    ).toBe(3);
  });

  it('parses JSX', () => {
    expect(
      findStaticTests({
        path: 'a.spec.tsx',
        content: `it('a', () => { render(<A b={() => 1}><C /></A>); expect(1).toBe(1); });`,
      }),
    ).toMatchObject([{ name: 'a', assertionCount: 1 }]);
  });
});

function _find(content: string) {
  return findStaticTests({ content, path: 'a.spec.ts' });
}
