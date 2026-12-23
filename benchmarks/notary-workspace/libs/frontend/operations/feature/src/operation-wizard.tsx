import { MoneyField, SelectField } from '@notary/shared-ui';
import { useState } from 'react';
import { createOperation, type Operation } from './operations.api';

type Step = 'type' | 'details' | 'summary';

export function OperationWizard({ onCreated }: { onCreated: (operation: Operation) => void }) {
  const [step, setStep] = useState<Step>('type');
  const [type, setType] = useState<Operation['type'] | ''>('');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const validate = () => {
    const newErrors = [
      ...(title.trim() === '' ? ['Le titre est obligatoire'] : []),
      ...(price === null ? ['Le prix est obligatoire'] : []),
    ];
    setErrors(newErrors);
    if (newErrors.length === 0) {
      setStep('summary');
    }
  };

  const save = async () => {
    setIsSaving(true);
    onCreated(await createOperation({ type: type as Operation['type'], title, price: price ?? 0 }));
  };

  switch (step) {
    case 'type':
      return (
        <section aria-label="Type de dossier">
          <SelectField
            label="Type"
            value={type}
            options={[
              { value: 'sale', label: 'Vente' },
              { value: 'rental', label: 'Location' },
            ]}
            onChange={setType}
          />
          <button disabled={type === ''} onClick={() => setStep('details')}>
            Suivant
          </button>
        </section>
      );
    case 'details':
      return (
        <section aria-label="Détails">
          <label>
            Titre
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <MoneyField label={type === 'sale' ? 'Prix de vente' : 'Loyer'} onChange={setPrice} />
          {errors.length > 0 && (
            <ul role="alert">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          )}
          <button onClick={() => setStep('type')}>Précédent</button>
          <button onClick={validate}>Suivant</button>
        </section>
      );
    case 'summary':
      return (
        <section aria-label="Résumé">
          <p>
            {title} : {price} €
          </p>
          <button disabled={isSaving} onClick={save}>
            {isSaving ? 'Création…' : 'Créer'}
          </button>
        </section>
      );
  }
}
