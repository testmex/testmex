import { formatMoney, euros } from '@notary/shared-util';
import { useEffect, useState } from 'react';
import { archiveOperation, fetchOperations, type Operation } from './operations.api';

export function OperationList() {
  const [operations, setOperations] = useState<Operation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [isOpenOnly, setIsOpenOnly] = useState(false);

  useEffect(() => {
    fetchOperations().then(setOperations, () => setError('Impossible de charger les dossiers'));
  }, []);

  const archive = async (id: string) => {
    await archiveOperation(id);
    setOperations((current) => current?.filter((operation) => operation.id !== id) ?? null);
  };

  if (error !== null) {
    return <p role="alert">{error}</p>;
  }
  if (operations === null) {
    return <p>Chargement…</p>;
  }

  const visibleOperations = operations
    .filter(({ title }) => title.toLowerCase().includes(search.toLowerCase()))
    .filter(({ status }) => !isOpenOnly || status === 'open');

  return (
    <>
      <label>
        Rechercher
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <label>
        <input type="checkbox" checked={isOpenOnly} onChange={(event) => setIsOpenOnly(event.target.checked)} />
        En cours
      </label>
      {visibleOperations.length === 0 && <p>Aucun dossier</p>}
      <ul>
        {visibleOperations.map(({ id, price, status, title }) => (
          <li key={id} className={`operation operation--${status}`}>
            <h3>{title}</h3>
            <span className="operation__price">{formatMoney(euros(price))}</span>
            <button type="button" disabled={status === 'closed'} onClick={() => archive(id)}>
              Archiver
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
