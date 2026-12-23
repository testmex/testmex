import { act, render, screen } from '@testing-library/react';
import { OperationWizard } from './operation-wizard';
import { createOperation } from './operations.api';
import { AppDriver } from './testing/app.driver';
import { createOperationFixture } from './testing/operations.mother';

jest.mock('./operations.api', () => ({
  ...jest.requireActual('./operations.api'),
  createOperation: jest.fn(),
}));

const createOperationMock = createOperation as jest.MockedFunction<typeof createOperation>;

describe('OperationWizard', () => {
  beforeEach(() => {
    createOperationMock.mockReset();
  });

  it('requires a type', () => {
    const { driver } = setup();
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled();

    driver.select('Type', 'sale');

    expect(screen.getByRole('button', { name: 'Suivant' })).toBeEnabled();
  });

  it.each([
    { type: 'sale', label: 'Prix de vente' },
    { type: 'rental', label: 'Loyer' },
  ])('asks for "$label" when the type is $type', ({ label, type }) => {
    const { driver } = setup();

    driver.select('Type', type);
    driver.click('Suivant');

    expect(screen.getByRole('region', { name: 'Détails' })).toBeInTheDocument();
    expect(screen.getByLabelText(label)).toBeInTheDocument();
  });

  it('validates details', () => {
    const { driver } = setup();
    driver.select('Type', 'sale');
    driver.click('Suivant');

    driver.click('Suivant');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Le titre est obligatoire',
      'Le prix est obligatoire',
    ]);

    driver.fill('Titre', 'Maison');
    driver.click('Suivant');
    driver.expectError('Le prix est obligatoire');
    expect(screen.getByRole('alert')).not.toHaveTextContent('Le titre est obligatoire');
  });

  it('keeps the title when going back', () => {
    const { driver } = setup();
    driver.select('Type', 'sale');
    driver.click('Suivant');
    driver.fill('Titre', 'Maison');

    driver.click('Précédent');
    expect(screen.getByLabelText('Type')).toHaveValue('sale');
    driver.click('Suivant');

    expect(screen.getByLabelText('Titre')).toHaveValue('Maison');
  });

  it('creates the operation once', async () => {
    let resolve!: (operation: ReturnType<typeof createOperationFixture>) => void;
    createOperationMock.mockReturnValue(new Promise((_resolve) => (resolve = _resolve)));
    const { driver, onCreated } = setup();
    driver.select('Type', 'sale');
    driver.click('Suivant');
    driver.fill('Titre', 'Maison');
    driver.fill('Prix de vente', '200 000');
    driver.click('Suivant');
    expect(screen.getByText('Maison : 200000 €')).toBeInTheDocument();

    driver.click('Créer');
    expect(screen.getByRole('button', { name: 'Création…' })).toBeDisabled();
    expect(onCreated).not.toHaveBeenCalled();
    await act(async () => resolve(createOperationFixture()));

    expect(createOperationMock).toHaveBeenCalledTimes(1);
    expect(createOperationMock).toHaveBeenCalledWith({ type: 'sale', title: 'Maison', price: 200_000 });
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'op-1' }));
  });

  function setup() {
    const onCreated = jest.fn();
    render(<OperationWizard onCreated={onCreated} />);
    return { driver: new AppDriver(), onCreated };
  }
});
