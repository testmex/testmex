import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { getPages, Pagination } from './pagination';

describe('getPages', () => {
  it.each([
    { current: 1, total: 1, pages: [1] },
    { current: 1, total: 5, pages: [1, 2, '…', 5] },
    { current: 5, total: 10, pages: [1, '…', 4, 5, 6, '…', 10] },
    { current: 3, total: 4, pages: [1, 2, 3, 4] },
  ])('page $current of $total shows $pages', ({ current, pages, total }) => {
    expect(getPages(current, total)).toEqual(pages);
  });
});

describe('Pagination', () => {
  it('is useless with a single page', () => {
    const { container } = render(<Pagination current={1} total={1} onChange={jest.fn()} />);

    expect(container.innerHTML).toBe('');
  });

  it('matches the snapshot', () => {
    const { container } = render(<Pagination current={2} total={9} onChange={jest.fn()} />);

    expect(container.textContent).toMatchInlineSnapshot(`"Précédent123…9Suivant"`);
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('2');
  });

  it('goes to a page', () => {
    const onChange = jest.fn();
    render(<Pagination current={2} total={9} onChange={onChange} />);

    fireEvent.click(screen.getByText('Suivant'));
    fireEvent.click(screen.getByText('Précédent'));
    fireEvent.click(screen.getByText('9'));

    expect(onChange.mock.calls).toEqual([[3], [1], [9]]);
  });

  it('disables buttons at both ends', () => {
    render(<Pagination current={1} total={2} onChange={jest.fn()} />);
    expect(screen.getByText('Précédent')).toBeDisabled();
    expect(screen.getByText('Suivant')).toBeEnabled();
    cleanup();

    render(<Pagination current={2} total={2} onChange={jest.fn()} />);
    expect(screen.getByText('Précédent')).toBeEnabled();
    expect(screen.getByText('Suivant')).toBeDisabled();
  });
});
