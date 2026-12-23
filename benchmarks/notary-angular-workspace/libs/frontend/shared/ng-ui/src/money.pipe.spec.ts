import { MoneyPipe } from './money.pipe';

describe('MoneyPipe', () => {
  const pipe = new MoneyPipe();

  it.each([
    [0, '0 €'],
    [950, '950 €'],
    [1234.5, '1 234,50 €'],
    [1_250_000, '1 250 000 €'],
    [-42, '-42 €'],
  ])('formats %d as "%s"', (amount, expected) => {
    expect(pipe.transform(amount)).toBe(expected);
  });

  it.each([null, undefined])('shows a dash for %p', (amount) => {
    expect(pipe.transform(amount)).toBe('—');
  });
});
