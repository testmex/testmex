import { MissingVariableError, renderTemplate } from './template';

describe(renderTemplate, () => {
  it('replaces variables', () => {
    expect(renderTemplate('{{seller}} vend à {{ buyer }}', { seller: 'Ada', buyer: 'Grace' })).toBe('Ada vend à Grace');
  });

  it('applies filters', () => {
    expect(renderTemplate('{{ name | upper }} {{name|quote}}', { name: 'Ada' })).toBe('ADA « Ada »');
  });

  it('throws when a variable is missing', () => {
    expect(() => renderTemplate('{{price}}', {})).toThrow(MissingVariableError);
    expect(() => renderTemplate('{{price}}', {})).toThrow(expect.objectContaining({ variable: 'price' }));
  });

  it('delegates missing variables', () => {
    const onMissing = jest.fn((variable: string) => `[${variable}]`);

    expect(renderTemplate('{{a}} {{b}}', { a: '1' }, { onMissing })).toBe('1 [b]');
    expect(onMissing).toHaveBeenCalledTimes(1);
    expect(onMissing).toHaveReturnedWith('[b]');
  });
});
