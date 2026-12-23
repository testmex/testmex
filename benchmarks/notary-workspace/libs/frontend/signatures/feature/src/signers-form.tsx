import { useState, type FormEvent } from 'react';

export interface Signer {
  name: string;
  email: string;
}

export function SignersForm({ onSubmit }: { onSubmit: (signers: Signer[]) => Promise<void> }) {
  const [signers, setSigners] = useState<Signer[]>([{ name: '', email: '' }]);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');

  const update = (index: number, change: Partial<Signer>) =>
    setSigners(signers.map((signer, i) => (i === index ? { ...signer, ...change } : signer)));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const invalidIndex = signers.findIndex(({ email }) => !email.includes('@'));
    if (invalidIndex !== -1) {
      setError(`L'email du signataire ${invalidIndex + 1} est invalide`);
      return;
    }
    setError(null);
    setState('sending');
    await onSubmit(signers);
    setState('sent');
  };

  if (state === 'sent') {
    return <p>Demande envoyée à {signers.length} signataires</p>;
  }

  return (
    <form onSubmit={submit} noValidate>
      {signers.map((signer, index) => (
        <fieldset key={index}>
          <legend>Signataire {index + 1}</legend>
          <input aria-label="Nom" value={signer.name} onChange={(event) => update(index, { name: event.target.value })} />
          <input
            aria-label="Email"
            type="email"
            value={signer.email}
            onChange={(event) => update(index, { email: event.target.value })}
          />
          {signers.length > 1 && (
            <button type="button" onClick={() => setSigners(signers.filter((_, i) => i !== index))}>
              Retirer
            </button>
          )}
        </fieldset>
      ))}
      {error && <p role="alert">{error}</p>}
      <button type="button" onClick={() => setSigners([...signers, { name: '', email: '' }])}>
        Ajouter un signataire
      </button>
      <button type="submit" disabled={state === 'sending'}>
        Envoyer
      </button>
    </form>
  );
}
