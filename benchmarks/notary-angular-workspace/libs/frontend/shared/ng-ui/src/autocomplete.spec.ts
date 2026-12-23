import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Autocomplete, SEARCH_DELAY } from './autocomplete';

describe('Autocomplete', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('searches once the user stops typing', async () => {
    const { advance, searched, user } = await setup();

    await user.type(screen.getByRole('combobox', { name: 'Ville' }), 'Ly');
    advance(SEARCH_DELAY - 1);
    expect(searched).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    advance(1);
    expect(searched).toHaveBeenCalledTimes(1);
    expect(searched).toHaveBeenCalledWith('Ly');
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('selects with the mouse', async () => {
    const { selected, type, user } = await setup();
    await type('Ly');

    await user.click(screen.getByRole('option', { name: 'Lyon' }));

    expect(selected).toHaveBeenCalledWith('Lyon');
    expect(screen.getByRole('combobox')).toHaveValue('Lyon');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('selects with the keyboard', async () => {
    const { selected, type, user } = await setup();
    await type('Ly');

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Lyss');

    await user.keyboard('{ArrowUp}{Enter}');
    expect(selected).toHaveBeenCalledWith('Lyon');
  });

  it('ignores "Enter" when no option is active', async () => {
    const { selected, type, user } = await setup();
    await type('Ly');

    await user.keyboard('{Enter}');

    expect(selected).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('closes with "Escape"', async () => {
    const { type, user } = await setup();
    await type('Ly');

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('Ly');
  });

  it('tells when nothing matches', async () => {
    const { type } = await setup({ options: [] });

    await type('zz');

    expect(screen.getByRole('listbox')).toHaveTextContent('Aucun résultat');
  });

  async function setup({ options = ['Lyon', 'Lyss'] } = {}) {
    const searched = jest.fn();
    const selected = jest.fn();
    const { detectChanges } = await render(Autocomplete, {
      inputs: { label: 'Ville', options },
      on: { searched, selected },
    });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime, delay: null });
    const advance = (duration: number) => {
      jest.advanceTimersByTime(duration);
      detectChanges();
    };
    return {
      advance,
      searched,
      selected,
      type: async (text: string) => {
        await user.type(screen.getByRole('combobox'), text);
        advance(SEARCH_DELAY);
      },
      user,
    };
  }
});
