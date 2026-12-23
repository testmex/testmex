import { fireEvent, render } from '@testing-library/react';
import { Accordion } from './accordion';

describe('Accordion', () => {
  it('is closed by default', () => {
    const { container } = render(<Accordion title="Diagnostics">DPE</Accordion>);

    expect(container.querySelector('.accordion__content')).not.toBeVisible();
    expect(container.querySelector('button')?.getAttribute('aria-expanded')).toBe('false');
    expect(container.firstElementChild?.classList.contains('accordion--open')).toBe(false);
  });

  it('toggles', () => {
    const { container } = render(<Accordion title="Diagnostics">DPE</Accordion>);
    const button = container.querySelector('button')!;

    fireEvent.click(button);
    expect(container.querySelector('.accordion__content')).toBeVisible();
    expect(container.firstElementChild).toHaveClass('accordion', 'accordion--open');

    fireEvent.click(button);
    expect(container.querySelector('.accordion__content')).not.toBeVisible();
  });
});
