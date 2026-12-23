import { parseCsv } from './csv';

describe('parseCsv', () => {
  for (const [name, newline] of [
    ['unix', '\n'],
    ['windows', '\r\n'],
  ]) {
    it(`supports ${name} new lines`, () => {
      expect(parseCsv(['nom;ville', 'Ada;Lyon'].join(newline))).toStrictEqual([{ nom: 'Ada', ville: 'Lyon' }]);
    });
  }

  it('keeps separators and quotes in quoted cells', () => {
    expect(parseCsv('nom;note\nAda;"a;b ""c"""')).toEqual([{ nom: 'Ada', note: 'a;b "c"' }]);
  });

  it('returns nothing for an empty file', () => {
    expect(parseCsv('')).toEqual([]);
  });

  it('tells which line is broken', () => {
    expect(() => parseCsv('a;b\n1;2\n1')).toThrowErrorMatchingInlineSnapshot(
      `"Line 3: expected 2 columns but got 1"`,
    );
  });

  it.skip('supports new lines in quoted cells', () => {
    expect(parseCsv('a\n"1\n2"')).toEqual([{ a: '1\n2' }]);
  });

  it.todo('detects the separator');
});
