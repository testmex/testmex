import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { TOAST_DURATION, ToasterProvider, useToaster } from './toaster';

describe('Toaster', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows a message then hides it', () => {
    setup();

    fireEvent.click(screen.getByText('Enregistrer'));
    expect(screen.getByRole('status')).toHaveTextContent('Enregistré 1');

    act(() => {
      jest.advanceTimersByTime(TOAST_DURATION - 1);
    });
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('stacks messages', () => {
    setup();

    fireEvent.click(screen.getByText('Enregistrer'));
    act(() => {
      jest.advanceTimersByTime(3_000);
    });
    fireEvent.click(screen.getByText('Enregistrer'));
    expect(screen.getAllByRole('status').map((toast) => toast.textContent)).toEqual(['Enregistré 1', 'Enregistré 2']);

    act(() => {
      jest.advanceTimersByTime(2_000);
    });
    expect(screen.getAllByRole('status').map((toast) => toast.textContent)).toEqual(['Enregistré 2']);
  });

  it('requires a provider', () => {
    const { result } = renderHook(() => useToaster());

    expect(() => result.current('oups')).toThrow('must be used in a ToasterProvider');
  });

  function setup() {
    render(
      <ToasterProvider>
        <SaveButton />
      </ToasterProvider>,
    );
  }
});

let count = 0;
beforeEach(() => {
  count = 0;
});

function SaveButton() {
  const show = useToaster();
  return <button onClick={() => show(`Enregistré ${++count}`)}>Enregistrer</button>;
}
