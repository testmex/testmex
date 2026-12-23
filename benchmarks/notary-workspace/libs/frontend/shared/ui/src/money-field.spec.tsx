import { fireEvent, render, screen } from '@testing-library/react';
import { MoneyField } from './money-field';

describe('MoneyField', () => {
  it.each([
    ['1234,5', 1234.5, '1 234,50'],
    ['200 000', 200000, '200 000,00'],
    ['0', 0, '0,00'],
  ])('formats "%s" on blur', (text, value, formatted) => {
    const { input, onChange } = setup();

    fireEvent.change(input, { target: { value: text } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(value);
    expect(input.value).toBe(formatted);
  });

  it.each(['abc', '-3'])('refuses "%s"', (text) => {
    const { input, onChange } = setup();

    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);

    expect(screen.getByRole('alert').textContent).toBe('Montant invalide');
    expect(input).toBeInvalid();
    expect(input).toHaveValue(text);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clears the error', () => {
    const { input, onChange } = setup();
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.blur(input);

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(null);
  });

  function setup() {
    const onChange = jest.fn();
    render(<MoneyField label="Prix" onChange={onChange} />);
    return { input: screen.getByLabelText<HTMLInputElement>('Prix'), onChange };
  }
});
