import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { ClickOutside } from './click-outside.directive';

describe('ClickOutside', () => {
  it('notifies when clicking outside', async () => {
    const { clickedOutside, user } = await setup();

    await user.click(screen.getByText('Dehors'));

    expect(clickedOutside).toHaveBeenCalledTimes(1);
  });

  it('does not notify when clicking inside', async () => {
    const { clickedOutside, user } = await setup();

    await user.click(screen.getByText('Dedans'));

    expect(clickedOutside).not.toHaveBeenCalled();
  });

  it('stops listening when destroyed', async () => {
    const { clickedOutside, fixture, user } = await setup();

    fixture.destroy();
    await user.click(document.body);

    expect(clickedOutside).not.toHaveBeenCalled();
  });

  async function setup() {
    const clickedOutside = jest.fn();
    const { fixture } = await render(
      `<div (ntClickOutside)="clickedOutside()"><button>Dedans</button></div><button>Dehors</button>`,
      { imports: [ClickOutside], componentProperties: { clickedOutside } },
    );
    return { clickedOutside, fixture, user: userEvent.setup() };
  }
});
