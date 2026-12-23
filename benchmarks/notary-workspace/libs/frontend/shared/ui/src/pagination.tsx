export function getPages(current: number, total: number): Array<number | '…'> {
  const pages = [1, current - 1, current, current + 1, total]
    .filter((page) => page >= 1 && page <= total)
    .filter((page, index, all) => all.indexOf(page) === index)
    .sort((a, b) => a - b);
  return pages.flatMap((page, index) => (index > 0 && page - pages[index - 1] > 1 ? ['…' as const, page] : [page]));
}

export function Pagination({ current, onChange, total }: { current: number; onChange: (page: number) => void; total: number }) {
  if (total <= 1) {
    return null;
  }
  return (
    <nav aria-label="Pagination">
      <button disabled={current === 1} onClick={() => onChange(current - 1)}>
        Précédent
      </button>
      {getPages(current, total).map((page, index) =>
        page === '…' ? (
          <span key={`gap-${index}`}>…</span>
        ) : (
          <button key={page} aria-current={page === current ? 'page' : undefined} onClick={() => onChange(page)}>
            {page}
          </button>
        ),
      )}
      <button disabled={current === total} onClick={() => onChange(current + 1)}>
        Suivant
      </button>
    </nav>
  );
}
