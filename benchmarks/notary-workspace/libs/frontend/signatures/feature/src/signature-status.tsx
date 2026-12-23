import { useEffect, useState } from 'react';

export type Status = 'pending' | 'signed' | 'refused';

const LABELS: Record<Status, string> = { pending: 'En attente', signed: 'Signé', refused: 'Refusé' };

export const POLLING_INTERVAL = 10_000;

export function SignatureStatus({ getStatus }: { getStatus: () => Promise<Status> }) {
  const [status, setStatus] = useState<Status>('pending');

  useEffect(() => {
    if (status !== 'pending') {
      return;
    }
    const timer = setInterval(async () => setStatus(await getStatus()), POLLING_INTERVAL);
    return () => clearInterval(timer);
  }, [getStatus, status]);

  return (
    <p role="status" data-status={status}>
      {LABELS[status]}
    </p>
  );
}
