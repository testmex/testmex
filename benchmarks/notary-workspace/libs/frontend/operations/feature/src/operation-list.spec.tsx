import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OperationList } from './operation-list';
import * as api from './operations.api';
import { AppDriver } from './testing/app.driver';
import { OPERATIONS } from './testing/operations.mother';

// Exports are read-only: this makes them compatible with `jest.spyOn`.
jest.mock('./operations.api', () => ({ __esModule: true, ...jest.requireActual('./operations.api') }));

describe('OperationList', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows a loader then the operations', async () => {
    const { driver } = setup();
    expect(screen.getByText('Chargement…')).toBeInTheDocument();

    await driver.waitUntilLoaded();

    expect(driver.getTitles()).toEqual(['Maison des Lilas', 'Appartement Bellecour', 'Loft Confluence']);
  });

  it('formats prices', async () => {
    const { container, driver } = setup();
    await driver.waitUntilLoaded();

    const prices = [...container.querySelectorAll('.operation__price')].map((price) => price.textContent);
    expect(prices).toEqual(['200 000,00 €', '900,00 €', '450 000,00 €']);
  });

  it('searches whatever the case', async () => {
    const { driver } = setup();
    await driver.waitUntilLoaded();

    driver.fill('Rechercher', 'LOFT');
    expect(driver.getTitles()).toEqual(['Loft Confluence']);

    driver.fill('Rechercher', 'château');
    expect(driver.getTitles()).toEqual([]);
    expect(screen.getByText('Aucun dossier')).toBeInTheDocument();
  });

  it('hides closed operations', async () => {
    const { driver } = setup();
    await driver.waitUntilLoaded();
    const checkbox = screen.getByLabelText('En cours');

    fireEvent.click(checkbox);

    expect(checkbox).toBeChecked();
    expect(driver.getTitles()).toEqual(['Maison des Lilas', 'Appartement Bellecour']);
  });

  it('archives an operation', async () => {
    const { archiveOperation, driver } = setup();
    await driver.waitUntilLoaded();

    driver.clickOn('Archiver', { title: 'Appartement Bellecour' });

    await waitFor(() => expect(driver.getTitles()).toEqual(['Maison des Lilas', 'Loft Confluence']));
    expect(archiveOperation).toHaveBeenCalledWith('op-2');
  });

  it('does not archive a closed operation', async () => {
    const { archiveOperation, container, driver } = setup();
    await driver.waitUntilLoaded();

    const button = container.querySelector('.operation--closed button')!;
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(archiveOperation).not.toHaveBeenCalled();
  });

  it('shows an error', async () => {
    jest.spyOn(api, 'fetchOperations').mockRejectedValue(new Error('HTTP 500'));
    render(<OperationList />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger les dossiers');
    expect(screen.queryByText('Chargement…')).not.toBeInTheDocument();
  });

  function setup() {
    jest.spyOn(api, 'fetchOperations').mockResolvedValue(OPERATIONS);
    const archiveOperation = jest.spyOn(api, 'archiveOperation').mockResolvedValue();
    return { archiveOperation, driver: new AppDriver(), ...render(<OperationList />) };
  }
});
