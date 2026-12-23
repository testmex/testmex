import { addDays, daysUntil, getDeadline, isBusinessDay, toIsoDay } from './dates';

describe('dates', () => {
  describe.each([
    { day: '2026-03-02', name: 'monday', expected: true },
    { day: '2026-03-07', name: 'saturday', expected: false },
    { day: '2026-03-08', name: 'sunday', expected: false },
    { day: '2026-07-14', name: 'bastille day', expected: false },
  ])('on a $name', ({ day, expected }) => {
    it(`${expected ? 'is' : 'is not'} a business day`, () => {
      expect(isBusinessDay(new Date(day))).toBe(expected);
    });
  });

  it('adds days across months', () => {
    expect(toIsoDay(addDays(new Date('2026-01-30'), 3))).toBe('2026-02-02');
  });

  it('extends a deadline that ends on a weekend', () => {
    expect(toIsoDay(getDeadline(new Date('2026-03-04'), 10))).toBe('2026-03-16');
  });

  it('keeps a deadline that ends on a business day', () => {
    expect(toIsoDay(getDeadline(new Date('2026-03-02'), 10))).toBe('2026-03-12');
  });

  describe('with a frozen clock', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-03-01T12:00:00Z'));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('counts the days that are left', () => {
      expect(daysUntil(new Date('2026-03-11T12:00:00Z'))).toBe(10);
    });

    it('rounds a started day up', () => {
      expect(daysUntil(new Date('2026-03-02T13:00:00Z'))).toBe(2);
    });
  });
});
