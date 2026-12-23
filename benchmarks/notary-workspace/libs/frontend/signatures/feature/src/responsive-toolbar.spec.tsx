import { act, render, screen } from '@testing-library/react';
import { ResponsiveToolbar } from './responsive-toolbar';

describe('ResponsiveToolbar', () => {
  let listeners: Set<() => void>;
  let matches: boolean;

  beforeEach(() => {
    listeners = new Set();
    window.matchMedia = jest.fn((query: string) => ({
      matches: matches && query === '(max-width: 600px)',
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })) as unknown as typeof window.matchMedia;
  });

  it('shows all actions on desktop', () => {
    matches = false;
    render(<ResponsiveToolbar actions={['Signer', 'Refuser']} />);

    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['Signer', 'Refuser']);
  });

  it('collapses actions on mobile', () => {
    matches = true;
    render(<ResponsiveToolbar actions={['Signer', 'Refuser']} />);

    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(screen.getByText('Actions (2)')).toBeInTheDocument();
  });

  it('follows the size of the window', () => {
    matches = false;
    const { unmount } = render(<ResponsiveToolbar actions={['Signer']} />);
    expect(screen.getByRole('toolbar')).toBeInTheDocument();

    matches = true;
    act(() => listeners.forEach((listener) => listener()));
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();

    unmount();
    expect(listeners.size).toBe(0);
  });
});
