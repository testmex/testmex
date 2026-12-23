import { useId, useState, type ReactNode } from 'react';

export function Tooltip({ children, text }: { children: ReactNode; text: string }) {
  const [isVisible, setIsVisible] = useState(false);
  const id = useId();

  return (
    <span
      tabIndex={0}
      aria-describedby={isVisible ? id : undefined}
      data-testid="tooltip-trigger"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
      onFocus={() => setIsVisible(true)}
      onBlur={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <span role="tooltip" id={id}>
          {text}
        </span>
      )}
    </span>
  );
}
