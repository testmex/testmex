import { useCallback, useMemo, useState } from 'react';

export function useSelection(ids: string[], { max = Infinity }: { max?: number } = {}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const toggle = useCallback(
    (id: string) =>
      setSelected((current) => {
        const next = new Set(current);
        if (!next.delete(id) && next.size < max) {
          next.add(id);
        }
        return next;
      }),
    [max],
  );
  const toggleAll = useCallback(
    () => setSelected((current) => (current.size === ids.length ? new Set() : new Set(ids.slice(0, max)))),
    [ids, max],
  );
  const visibleSelection = useMemo(() => ids.filter((id) => selected.has(id)), [ids, selected]);

  return { selected: visibleSelection, toggle, toggleAll };
}
