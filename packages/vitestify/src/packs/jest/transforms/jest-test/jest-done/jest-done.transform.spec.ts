import { describe, expect, it } from 'vitest';
import { transformTestFile as runTransformTestFile } from '../../../testing';
import { jestDoneTransform } from './jest-done.transform';

describe(jestDoneTransform.name, () => {
  it('replaces `done` with a promise', async () => {
    expect(
      await transformTestFile(`\
describe('oven', () => {
  it('heats', (done) => {
    oven.on('ready', () => {
      expect(oven.temperature).toBe(180);
      done();
    });
  });
});
`),
    ).toBe(`\
describe('oven', () => {
  it('heats', () => new Promise<void>((resolve, reject) => {
    const done = (error?: unknown) => (error ? reject(error) : resolve());
    oven.on('ready', () => {
      expect(oven.temperature).toBe(180);
      done();
    });
  }));
});
`);
  });

  it('supports other names, types, function expressions, and timeouts', async () => {
    expect(
      await transformTestFile(`\
it.only('heats', function (cb: jest.DoneCallback) { oven.heat(cb); }, 1000);
`),
    ).toBe(`\
it.only('heats', () => new Promise<void>((resolve, reject) => {
  const cb = (error?: unknown) => (error ? reject(error) : resolve());
 oven.heat(cb);
}), 1000);
`);
  });

  it('supports hooks and expression bodies', async () => {
    expect(await transformTestFile(`beforeEach(done => oven.heat(done));`))
      .toBe(`\
beforeEach(() => new Promise<void>((resolve, reject) => {
  const done = (error?: unknown) => (error ? reject(error) : resolve());
  oven.heat(done);
}));`);
  });

  it('leaves parameterized tests and tests without callback as is', async () => {
    const content = `\
it('heats', async () => {});
it.each([180, 200])('heats at %d', (temperature) => {});
`;

    expect(await transformTestFile(content)).toBe(content);
  });

  it('leaves the context of Vitest tests as is', async () => {
    const content = `\
import { it } from 'vitest';
it('heats', (context) => {});
`;

    expect(await transformTestFile(content)).toBe(content);
  });
});

function transformTestFile(content: string) {
  return runTransformTestFile(content, { transforms: [jestDoneTransform] });
}
