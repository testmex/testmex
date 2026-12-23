import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Subject } from 'rxjs';
import { DocumentForm } from './document-form';
import { DocumentsService, type NotaryDocument } from './documents.service';
import { createDocument } from './testing/documents.mother';

describe('DocumentForm', () => {
  it('requires a title', async () => {
    const { create, user } = await setup();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Le titre est obligatoire');
    expect(create).not.toHaveBeenCalled();
  });

  it.each(['0', '501'])('refuses %s pages', async (pageCount) => {
    const { create, user } = await setup();
    await user.type(screen.getByLabelText('Titre'), 'Compromis');

    await user.clear(screen.getByLabelText('Pages'));
    await user.type(screen.getByLabelText('Pages'), pageCount);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Entre 1 et 500 pages');
    expect(create).not.toHaveBeenCalled();
  });

  it('saves once', async () => {
    const { create, response, detectChanges, saved, user } = await setup();
    await user.type(screen.getByLabelText('Titre'), 'Compromis');
    await user.clear(screen.getByLabelText('Pages'));
    await user.type(screen.getByLabelText('Pages'), '12');

    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(screen.getByRole('button', { name: 'Enregistrement…' })).toBeDisabled();
    expect(saved).not.toHaveBeenCalled();

    response.next(createDocument());
    response.complete();
    detectChanges();
    expect(create.mock.calls).toEqual([[{ title: 'Compromis', pageCount: 12 }]]);
    expect(saved).toHaveBeenCalledWith(createDocument());
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
    expect(screen.getByLabelText('Titre')).toHaveValue('');
  });

  it('keeps the values when saving fails', async () => {
    const { response, detectChanges, user } = await setup();
    await user.type(screen.getByLabelText('Titre'), 'Compromis');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    response.complete();
    detectChanges();

    expect(screen.getByLabelText('Titre')).toHaveValue('Compromis');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
  });

  async function setup() {
    const response = new Subject<NotaryDocument>();
    const create = jest.fn(() => response);
    const saved = jest.fn();
    const { detectChanges } = await render(DocumentForm, {
      providers: [{ provide: DocumentsService, useValue: { create } }],
      on: { saved },
    });
    return { create, detectChanges, response, saved, user: userEvent.setup() };
  }
});
