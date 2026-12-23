import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tabs } from './tabs';

describe('Tabs', () => {
  it('shows the first tab', () => {
    setup();

    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Parties' })).toHaveAttribute('aria-selected', 'true');
    expect(within(screen.getByRole('tabpanel')).getByText('Ada et Grace')).toBeInTheDocument();
  });

  it('changes tab on click', async () => {
    const { onChange, user } = setup();

    await user.click(screen.getByRole('tab', { name: 'Prix' }));

    expect(screen.getByRole('tabpanel')).toHaveTextContent('200 000 €');
    expect(screen.queryByText('Ada et Grace')).not.toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith('price');
  });

  it('does not activate a disabled tab', async () => {
    const { onChange, user } = setup();

    await user.click(screen.getByRole('tab', { name: 'Annexes' }));

    expect(screen.getByRole('tab', { name: 'Annexes' })).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is navigable with the keyboard and skips disabled tabs', async () => {
    const { onChange, user } = setup();

    await user.tab();
    expect(screen.getByRole('tab', { name: 'Parties' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Prix' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Parties' })).toHaveFocus();
    expect(onChange.mock.calls).toEqual([['price'], ['parties']]);
  });

  function setup() {
    const onChange = jest.fn();
    render(
      <Tabs
        onChange={onChange}
        tabs={[
          { id: 'parties', label: 'Parties', content: <p>Ada et Grace</p> },
          { id: 'annexes', label: 'Annexes', content: <p>Aucune</p>, isDisabled: true },
          { id: 'price', label: 'Prix', content: <p>200 000 €</p> },
        ]}
      />,
    );
    return { onChange, user: userEvent.setup() };
  }
});
