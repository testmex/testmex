import { deepDiff } from './deep-diff';

describe('deepDiff', () => {
  test('identical values', () => {
    expect(deepDiff({ a: [1, 2] }, { a: [1, 2] })).toHaveLength(0);
  });

  test('nested changes', () => {
    expect(
      deepDiff(
        { seller: { name: 'Ada', age: 36 }, price: 1 },
        { seller: { name: 'Grace', age: 36 }, price: 2 },
      ),
    ).toMatchInlineSnapshot(`
[
  {
    "after": 2,
    "before": 1,
    "path": "price",
  },
  {
    "after": "Grace",
    "before": "Ada",
    "path": "seller.name",
  },
]
`);
  });

  test('added and removed keys', () => {
    expect(deepDiff({ a: 1 }, { b: 2 })).toMatchSnapshot();
  });

  test('NaN is equal to itself', () => {
    expect(deepDiff(NaN, NaN)).toEqual([]);
  });
});
