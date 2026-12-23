import { useState } from 'react';

export function ShareLink({ url }: { url: string }) {
  const [message, setMessage] = useState('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Lien copié');
    } catch {
      setMessage(`Copiez ce lien : ${url}`);
    }
  };

  return (
    <div>
      <button onClick={copy}>Copier le lien</button>
      <output>{message}</output>
    </div>
  );
}
