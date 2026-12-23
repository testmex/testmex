import { describe, expect, it } from 'vitest';
import { transformTestFile as runTransformTestFile } from '../../../testing';
import { jestEachTitleTransform } from './jest-each-title.transform';

describe(jestEachTitleTransform.name, () => {
  it('rewrites `%p` → `%j` in titles of parameterized tests', async () => {
    expect(
      await transformTestFile(`\
describe.each([{ a: 1 }])('oven %p', () => {
  it.only.each([[1, 2]])('heats %p to %p', (a, b) => {});
});
`),
    ).toBe(`\
describe.each([{ a: 1 }])('oven %j', () => {
  it.only.each([[1, 2]])('heats %j to %j', (a, b) => {});
});
`);
  });

  it('leaves other strings as is', async () => {
    const content = `\
it('prints %p', () => {});
it.each(['%p'])('is 100%%pure %s', (value) => { log('%p', value); });
`;

    expect(await transformTestFile(content)).toBe(content);
  });
});

function transformTestFile(content: string) {
  return runTransformTestFile(content, {
    transforms: [jestEachTitleTransform],
  });
}
