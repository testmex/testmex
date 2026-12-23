import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tooltip } from './tooltip';

describe('Tooltip', () => {
  it('shows on hover', async () => {
    const user = userEvent.setup();
    render(<Tooltip text="Obligatoire">Prix</Tooltip>);

    await user.hover(screen.getByTestId('tooltip-trigger'));
    expect(screen.getByRole('tooltip')).toHaveTextContent('Obligatoire');
    expect(screen.getByTestId('tooltip-trigger')).toHaveAccessibleDescription('Obligatoire');

    await user.unhover(screen.getByTestId('tooltip-trigger'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('shows on focus', () => {
    render(<Tooltip text="Obligatoire">Prix</Tooltip>);

    fireEvent.focus(screen.getByTestId('tooltip-trigger'));
    expect(screen.getByRole('tooltip')).toBeVisible();

    fireEvent.blur(screen.getByTestId('tooltip-trigger'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
