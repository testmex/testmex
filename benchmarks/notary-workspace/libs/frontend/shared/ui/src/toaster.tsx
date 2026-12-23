import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface Toast {
  id: number;
  message: string;
}

const ToasterContext = createContext<(message: string) => void>(() => {
  throw new Error('useToaster must be used in a ToasterProvider');
});

export const TOAST_DURATION = 5_000;

export function ToasterProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const show = useCallback((message: string) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { id, message }]);
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), TOAST_DURATION);
  }, []);

  return (
    <ToasterContext.Provider value={show}>
      {children}
      <ul aria-label="Notifications">
        {toasts.map(({ id, message }) => (
          <li key={id} role="status">
            {message}
          </li>
        ))}
      </ul>
    </ToasterContext.Provider>
  );
}

export function useToaster() {
  return useContext(ToasterContext);
}
