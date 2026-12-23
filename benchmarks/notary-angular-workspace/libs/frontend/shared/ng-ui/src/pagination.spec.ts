import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Pagination } from './pagination';

describe('Pagination', () => {
  it('marks the current page', async () => {
    await setup({ page: 2, pageCount: 3 });

    expect(screen.getByRole('button', { current: 'page' })).toHaveTextContent('2');
  });

  it('disables "Précédent" on the first page', async () => {
    await setup({ page: 1, pageCount: 3 });

    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeEnabled();
  });

  it('disables "Suivant" on the last page', async () => {
    const { rerender } = await setup({ page: 2, pageCount: 3 });
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeEnabled();

    await rerender({ inputs: { page: 3, pageCount: 3 } });

    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled();
  });

  it('asks for another page', async () => {
    const { pageChange, user } = await setup({ page: 2, pageCount: 3 });

    await user.click(screen.getByRole('button', { name: 'Suivant' }));
    await user.click(screen.getByRole('button', { name: 'Précédent' }));

    expect(pageChange.mock.calls).toEqual([[3], [1]]);
  });

  it('ignores clicks on the current page', async () => {
    const { pageChange, user } = await setup({ page: 2, pageCount: 3 });

    await user.click(screen.getByRole('button', { name: '2' }));

    expect(pageChange).not.toHaveBeenCalled();
  });

  async function setup(inputs: { page: number; pageCount: number }) {
    const pageChange = jest.fn();
    const { rerender } = await render(Pagination, { inputs, on: { pageChange } });
    return { pageChange, rerender, user: userEvent.setup() };
  }
});
