import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OperationDetails } from './operation-details';
import { createOperationFixture } from './testing/operations.mother';

jest.mock('./operation-map', () => ({
  OperationMap: ({ address }: { address: string }) => <div data-testid="map">{address}</div>,
}));

describe('OperationDetails', () => {
  it('shows the price on demand', async () => {
    const { user } = setup();
    expect(screen.getByText('200000 €')).not.toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Prix' }));

    expect(screen.getByText('200000 €')).toBeVisible();
  });

  it('shows the map', async () => {
    const { user } = setup();
    expect(screen.queryByTestId('map')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Carte' }));

    expect(screen.getByTestId('map')).toHaveTextContent('Maison des Lilas');
  });

  it('deletes after a confirmation', async () => {
    const { onDelete, user } = setup();

    await user.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(await screen.findByText('Confirmer'));

    expect(onDelete).toHaveBeenCalledWith('op-1');
  });

  it('can be cancelled', async () => {
    const { onDelete, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Supprimer' }));

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  function setup() {
    const onDelete = jest.fn();
    render(<OperationDetails operation={createOperationFixture()} onDelete={onDelete} />);
    return { onDelete, user: userEvent.setup() };
  }
});
