import { useState, type KeyboardEvent, type ReactNode } from 'react';

export interface Tab {
  id: string;
  label: string;
  content: ReactNode;
  isDisabled?: boolean;
}

export function Tabs({ onChange, tabs }: { onChange?: (id: string) => void; tabs: Tab[] }) {
  const [activeId, setActiveId] = useState(tabs[0].id);

  const activate = (id: string) => {
    setActiveId(id);
    onChange?.(id);
    document.getElementById(`tab-${id}`)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step === undefined) {
      return;
    }
    const enabledTabs = tabs.filter((tab) => !tab.isDisabled);
    const index = enabledTabs.findIndex((tab) => tab.id === activeId);
    activate(enabledTabs[(index + step + enabledTabs.length) % enabledTabs.length].id);
  };

  return (
    <div>
      <div role="tablist" onKeyDown={onKeyDown}>
        {tabs.map(({ id, isDisabled, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={id === activeId}
            tabIndex={id === activeId ? 0 : -1}
            disabled={isDisabled}
            onClick={() => activate(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`tab-${activeId}`}>
        {tabs.find(({ id }) => id === activeId)?.content}
      </div>
    </div>
  );
}
