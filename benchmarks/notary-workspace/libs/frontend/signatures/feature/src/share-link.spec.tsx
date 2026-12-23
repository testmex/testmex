import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ShareLink } from './share-link';

describe('ShareLink', () => {
  const writeText = jest.fn();

  beforeAll(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  beforeEach(() => {
    writeText.mockReset();
  });

  it('copies the link', async () => {
    writeText.mockResolvedValue(undefined);
    const { container } = render(<ShareLink url="https://notary.test/s/1" />);
    expect(container.querySelector('output')?.textContent).toBe('');

    fireEvent.click(screen.getByText('Copier le lien'));

    await screen.findByText('Lien copié');
    expect(writeText).toHaveBeenCalledWith('https://notary.test/s/1');
  });

  it('falls back to the url', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    const { container } = render(<ShareLink url="https://notary.test/s/1" />);

    fireEvent.click(screen.getByText('Copier le lien'));

    await waitFor(() => {
      expect(container.querySelector('output')).toHaveTextContent('Copiez ce lien : https://notary.test/s/1');
    });
  });
});
