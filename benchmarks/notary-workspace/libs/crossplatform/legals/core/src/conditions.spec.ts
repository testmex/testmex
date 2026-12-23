import { Condition, evaluate, getUsedFields } from './conditions';

const isMarried: Condition = { type: 'equals', field: 'status', value: 'married' };
const isExpensive: Condition = { type: 'greaterThan', field: 'price', value: 100 };
const hasGarage: Condition = { type: 'includes', field: 'annexes', value: 'garage' };

describe('conditions', () => {
  describe('evaluate', () => {
    it.each<[string, Condition, Record<string, unknown>, boolean]>([
      ['equals', isMarried, { status: 'married' }, true],
      ['equals with another value', isMarried, { status: 'single' }, false],
      ['equals without answer', isMarried, {}, false],
      ['greaterThan', isExpensive, { price: 101 }, true],
      ['greaterThan with the same value', isExpensive, { price: 100 }, false],
      ['greaterThan with a text', isExpensive, { price: '101' }, false],
      ['includes', hasGarage, { annexes: ['garage'] }, true],
      ['includes with a scalar', hasGarage, { annexes: 'garage' }, false],
    ])('%s', (_, condition, answers, expected) => {
      expect(evaluate(condition, answers)).toBe(expected);
    });

    it.each([
      [{ status: 'married', price: 200 }, { and: true, or: true }],
      [{ status: 'married', price: 50 }, { and: false, or: true }],
      [{ status: 'single', price: 50 }, { and: false, or: false }],
    ])('combines conditions for %p', (answers, expected) => {
      const conditions = [isMarried, isExpensive];

      expect(evaluate({ type: 'and', conditions }, answers)).toBe(expected.and);
      expect(evaluate({ type: 'or', conditions }, answers)).toBe(expected.or);
    });

    it('negates', () => {
      expect(evaluate({ type: 'not', condition: isMarried }, {})).toBe(true);
    });

    it('an empty "and" is true while an empty "or" is false', () => {
      expect(evaluate({ type: 'and', conditions: [] }, {})).toBe(true);
      expect(evaluate({ type: 'or', conditions: [] }, {})).toBe(false);
    });
  });

  it('lists used fields once', () => {
    expect(
      getUsedFields({
        type: 'or',
        conditions: [isMarried, { type: 'not', condition: { type: 'and', conditions: [isMarried, hasGarage] } }],
      }),
    ).toEqual(['status', 'annexes']);
  });
});
