import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Popin({ children, isOpen, onClose, title }: { children: ReactNode; isOpen: boolean; onClose: () => void; title: string }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return createPortal(
    <div className="popin-backdrop" onClick={onClose} style={{ position: 'fixed', inset: 0, padding: 40 }}>
      <div role="dialog" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        <button ref={closeRef} type="button" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>,
    document.body,
  );
}
