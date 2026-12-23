import { Accordion, Popin, Tabs } from '@notary/shared-ui';
import { useCallback, useState } from 'react';
import { OperationMap } from './operation-map';
import type { Operation } from './operations.api';

export function OperationDetails({ onDelete, operation }: { onDelete: (id: string) => void; operation: Operation }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const close = useCallback(() => setIsConfirming(false), []);

  return (
    <article>
      <h1>{operation.title}</h1>
      <Tabs
        tabs={[
          { id: 'info', label: 'Informations', content: <Accordion title="Prix">{operation.price} €</Accordion> },
          { id: 'map', label: 'Carte', content: <OperationMap address={operation.title} /> },
        ]}
      />
      <button onClick={() => setIsConfirming(true)}>Supprimer</button>
      <Popin isOpen={isConfirming} onClose={close} title="Confirmation">
        <button onClick={() => onDelete(operation.id)}>Confirmer</button>
      </Popin>
    </article>
  );
}
