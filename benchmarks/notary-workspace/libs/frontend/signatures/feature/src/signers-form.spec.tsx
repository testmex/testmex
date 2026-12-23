import { render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SignersForm } from './signers-form';

describe('SignersForm', () => {
  it('sends the request to all signers', async () => {
    const { fillSigner, onSubmit, user } = setup();

    await fillSigner(1, { name: 'Ada', email: 'ada@example.com' });
    await user.click(screen.getByText('Ajouter un signataire'));
    await fillSigner(2, { name: 'Grace', email: 'grace@example.com' });
    await user.click(screen.getByText('Envoyer'));

    expect(await screen.findByText('Demande envoyée à 2 signataires')).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith([
      { name: 'Ada', email: 'ada@example.com' },
      { name: 'Grace', email: 'grace@example.com' },
    ]);
  });

  it('removes a signer', async () => {
    const { fillSigner, user } = setup();
    await fillSigner(1, { name: 'Ada', email: 'ada@example.com' });
    expect(screen.queryByText('Retirer')).toBeNull();
    await user.click(screen.getByText('Ajouter un signataire'));

    await user.click(screen.getAllByText('Retirer')[0]);

    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(screen.getByLabelText('Nom')).toHaveValue('');
  });

  it('tells which email is invalid', async () => {
    const { fillSigner, onSubmit, user } = setup();
    await fillSigner(1, { name: 'Ada', email: 'ada@example.com' });
    await user.click(screen.getByText('Ajouter un signataire'));
    await fillSigner(2, { name: 'Grace', email: 'nope' });

    await user.click(screen.getByText('Envoyer'));

    expect(screen.getByRole('alert')).toHaveTextContent("L'email du signataire 2 est invalide");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits with the keyboard', async () => {
    const { onSubmit, user } = setup();

    await user.type(screen.getByLabelText('Email'), 'ada@example.com{Enter}');

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('can not be sent twice', async () => {
    let resolve!: () => void;
    const { fillSigner, onSubmit, user } = setup({ onSubmit: () => new Promise<void>((r) => (resolve = r)) });
    await fillSigner(1, { name: 'Ada', email: 'ada@example.com' });
    await user.click(screen.getByText('Envoyer'));

    expect(screen.getByText('Envoyer')).toBeDisabled();
    await user.click(screen.getByText('Envoyer'));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    const removed = waitForElementToBeRemoved(() => screen.queryByText('Envoyer'));
    resolve();
    await removed;
  });

  function setup({ onSubmit = async () => {} }: { onSubmit?: () => Promise<void> } = {}) {
    const user = userEvent.setup();
    const onSubmitMock = jest.fn(onSubmit);
    render(<SignersForm onSubmit={onSubmitMock} />);
    return {
      onSubmit: onSubmitMock,
      user,
      async fillSigner(position: number, { email, name }: { email: string; name: string }) {
        const group = within(screen.getByRole('group', { name: `Signataire ${position}` }));
        await user.type(group.getByLabelText('Nom'), name);
        await user.type(group.getByLabelText('Email'), email);
      },
    };
  }
});
