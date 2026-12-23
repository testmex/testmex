import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { SelectField } from './select-field';

describe('SelectField', () => {
  it('has no value at first', () => {
    render(<Host onChange={jest.fn()} />);

    expect(screen.getByLabelText('Type')).toHaveDisplayValue('Choisir…');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Choisir…', 'Vente', 'Location']);
  });

  it('selects with the mouse', async () => {
    const onChange = jest.fn();
    render(<Host onChange={onChange} />);

    await userEvent.selectOptions(screen.getByLabelText('Type'), 'Location');

    expect(onChange).toHaveBeenCalledWith('rental');
    expect(screen.getByLabelText('Type')).toHaveValue('rental');
    expect(screen.getByRole<HTMLOptionElement>('option', { name: 'Location' }).selected).toBe(true);
  });

  it('notifies changes', () => {
    const onChange = jest.fn();
    render(<Host onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'sale' } });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('sale');
  });
});

function Host({ onChange }: { onChange: (value: string) => void }) {
  const [value, setValue] = useState<'sale' | 'rental' | ''>('');
  return (
    <SelectField
      label="Type"
      value={value}
      options={[
        { value: 'sale', label: 'Vente' },
        { value: 'rental', label: 'Location' },
      ]}
      onChange={(newValue) => {
        setValue(newValue);
        onChange(newValue);
      }}
    />
  );
}
