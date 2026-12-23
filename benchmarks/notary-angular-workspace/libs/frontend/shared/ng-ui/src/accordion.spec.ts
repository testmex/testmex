import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Accordion } from './accordion';

describe('Accordion', () => {
  it('is closed by default', async () => {
    await setup();

    expect(screen.getByRole('button', { name: 'Vendeur' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByText('Camille Martin')).not.toBeInTheDocument();
  });

  it('opens and closes', async () => {
    const { isOpen, user } = await setup();

    await user.click(screen.getByRole('button', { name: 'Vendeur' }));
    expect(screen.getByRole('region', { name: 'Vendeur' })).toHaveTextContent('Camille Martin');
    expect(isOpen()).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Vendeur' }));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(isOpen()).toBe(false);
  });

  it('is opened by its parent', async () => {
    const { detectChanges, isOpen } = await setup();

    isOpen.set(true);
    detectChanges();

    expect(screen.getByText('Camille Martin')).toBeVisible();
  });

  async function setup() {
    const isOpen = signal(false);
    const { detectChanges } = await render(
      `<nt-accordion title="Vendeur" [(isOpen)]="isOpen"><p>Camille Martin</p></nt-accordion>`,
      { imports: [Accordion], componentProperties: { isOpen } },
    );
    return { detectChanges, isOpen, user: userEvent.setup() };
  }
});
