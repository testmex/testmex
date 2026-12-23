import { act, render, screen } from '@testing-library/react';
import { POLLING_INTERVAL, SignatureStatus, type Status } from './signature-status';

describe('SignatureStatus', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('polls until it is signed', async () => {
    const getStatus = jest.fn<Promise<Status>, []>().mockResolvedValueOnce('pending').mockResolvedValue('signed');
    render(<SignatureStatus getStatus={getStatus} />);
    expect(screen.getByRole('status')).toHaveTextContent('En attente');

    await tick();
    expect(screen.getByRole('status')).toHaveTextContent('En attente');
    await tick();
    expect(screen.getByRole('status')).toHaveTextContent('Signé');
    await tick();

    expect(getStatus).toHaveBeenCalledTimes(2);
  });

  it('shows a refusal', async () => {
    render(<SignatureStatus getStatus={async () => 'refused'} />);

    await tick();

    expect(screen.getByText('Refusé')).toHaveAttribute('data-status', 'refused');
  });

  it('stops polling when it is removed', async () => {
    const getStatus = jest.fn(async (): Promise<Status> => 'pending');
    const { unmount } = render(<SignatureStatus getStatus={getStatus} />);

    unmount();
    await tick();

    expect(getStatus).not.toHaveBeenCalled();
  });

  async function tick() {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLLING_INTERVAL);
    });
  }
});
