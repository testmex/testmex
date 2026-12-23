import { fireEvent, render, screen } from '@testing-library/react';
import { Popin } from './popin';

describe('Popin', () => {
  it('is hidden when closed', () => {
    setup({ isOpen: false });

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is rendered out of its parent', () => {
    const { container } = setup();

    expect(container).toBeEmptyDOMElement();
    expect(screen.getByRole('dialog', { name: 'Supprimer' })).toHaveTextContent('Êtes-vous sûr ?');
  });

  it('focuses the close button', () => {
    setup();

    expect(screen.getByText('Fermer')).toHaveFocus();
  });

  it('closes with the button', () => {
    const { onClose } = setup();

    fireEvent.click(screen.getByText('Fermer'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with escape', () => {
    const { onClose } = setup();

    fireEvent.keyDown(document, { key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when clicking on the backdrop but not on the content', () => {
    const { onClose } = setup();

    fireEvent.click(screen.getByText('Êtes-vous sûr ?'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector('.popin-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stops listening once closed', () => {
    const { onClose, rerender } = setup();

    rerender(
      <Popin isOpen={false} onClose={onClose} title="Supprimer">
        <p>Êtes-vous sûr ?</p>
      </Popin>,
    );
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
  });

  function setup({ isOpen = true } = {}) {
    const onClose = jest.fn();
    return {
      onClose,
      ...render(
        <Popin isOpen={isOpen} onClose={onClose} title="Supprimer">
          <p>Êtes-vous sûr ?</p>
        </Popin>,
      ),
    };
  }
});
