import { useEffect, useRef, useState } from 'react';

/** Signing is only possible once the end of the contract has been displayed. */
export function ReadingTracker({ onSign, paragraphs }: { onSign: () => void; paragraphs: string[] }) {
  const endRef = useRef<HTMLDivElement>(null);
  const [isRead, setIsRead] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setIsRead(true);
        observer.disconnect();
      }
    });
    observer.observe(endRef.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div>
      <button disabled={!isRead} onClick={onSign}>
        Signer
      </button>
      <div data-testid="contract" style={{ height: 100, overflow: 'auto' }}>
        {paragraphs.map((paragraph) => (
          <p key={paragraph} style={{ height: 200 }}>
            {paragraph}
          </p>
        ))}
        <div ref={endRef} data-testid="end" style={{ height: 1 }} />
      </div>
    </div>
  );
}
