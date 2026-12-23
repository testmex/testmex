import { useId, useState, type ReactNode } from 'react';

export function Accordion({ children, title }: { children: ReactNode; title: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();

  return (
    <section className={isOpen ? 'accordion accordion--open' : 'accordion'}>
      <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen(!isOpen)}>
        {title}
      </button>
      <div id={id} className="accordion__content" hidden={!isOpen}>
        {children}
      </div>
    </section>
  );
}
