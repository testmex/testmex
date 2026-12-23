import { act, fireEvent, render, screen } from '@testing-library/react';
import { ReadingTracker } from './reading-tracker';

describe('ReadingTracker', () => {
  const observe = jest.fn();
  const disconnect = jest.fn();
  let notify: (entries: Array<{ isIntersecting: boolean }>) => void;

  beforeEach(() => {
    observe.mockClear();
    disconnect.mockClear();
    window.IntersectionObserver = jest.fn().mockImplementation((callback) => {
      notify = callback;
      return { observe, disconnect };
    });
  });

  it('observes the end of the contract', () => {
    render(<ReadingTracker paragraphs={['1', '2']} onSign={jest.fn()} />);

    expect(observe).toHaveBeenCalledWith(screen.getByTestId('end'));
    expect(screen.getByText('Signer')).toBeDisabled();
  });

  it('can be signed once read', () => {
    const onSign = jest.fn();
    render(<ReadingTracker paragraphs={['1', '2']} onSign={onSign} />);

    act(() => notify([{ isIntersecting: false }]));
    expect(screen.getByText('Signer')).toBeDisabled();
    act(() => notify([{ isIntersecting: true }]));
    fireEvent.click(screen.getByText('Signer'));

    expect(onSign).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalled();
  });
});
