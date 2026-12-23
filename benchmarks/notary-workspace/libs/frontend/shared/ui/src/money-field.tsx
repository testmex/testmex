import { useState } from 'react';

export function MoneyField({ label, onChange }: { label: string; onChange: (value: number | null) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const commit = () => {
    const normalized = text.replace(/\s/g, '').replace(',', '.');
    if (normalized === '') {
      setError(null);
      onChange(null);
      return;
    }
    const value = Number(normalized);
    if (Number.isNaN(value) || value < 0) {
      setError('Montant invalide');
      return;
    }
    setError(null);
    setText(value.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
    onChange(value);
  };

  return (
    <label>
      {label}
      <input
        value={text}
        aria-invalid={error !== null}
        placeholder="0,00"
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
      />
      {error && <span role="alert">{error}</span>}
    </label>
  );
}
