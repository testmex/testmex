import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 600px)';

export function ResponsiveToolbar({ actions }: { actions: string[] }) {
  const isMobile = useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(QUERY);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(QUERY).matches,
  );

  return isMobile ? (
    <details>
      <summary>Actions ({actions.length})</summary>
    </details>
  ) : (
    <div role="toolbar">
      {actions.map((action) => (
        <button key={action}>{action}</button>
      ))}
    </div>
  );
}
