import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { AppointmentCalendar } from './appointment-calendar';
import { createAppointment } from './testing/appointments.mother';

describe('AppointmentCalendar', () => {
  it('shows the weeks of the month', async () => {
    const { getWeeks } = await setup({ initialMonth: '2025-02' });

    expect(getWeeks()).toMatchInlineSnapshot(`
      [
        "· · · · · 1 2",
        "3 4 5 6 7 8 9",
        "10 11 12 13 14 15 16",
        "17 18 19 20 21 22 23",
        "24 25 26 27 28 · ·",
      ]
    `);
  });

  it('matches the snapshot', async () => {
    const { container } = await setup({ initialMonth: '2021-02' });

    expect(container.querySelector('table')).toMatchSnapshot();
  });

  it('moves across years', async () => {
    const { user } = await setup({ initialMonth: '2024-12' });

    await user.click(screen.getByRole('button', { name: 'Mois suivant' }));
    expect(screen.getByRole('heading')).toHaveTextContent('janvier 2025');

    await user.click(screen.getByRole('button', { name: 'Mois précédent' }));
    await user.click(screen.getByRole('button', { name: 'Mois précédent' }));
    expect(screen.getByRole('heading')).toHaveTextContent('novembre 2024');
  });

  it('highlights busy days of the current month', async () => {
    const { getBusyDays, user } = await setup({
      appointments: [
        createAppointment({ date: '2025-03-14T10:00' }),
        createAppointment({ id: 'app-2', date: '2025-04-02T10:00' }),
        createAppointment({ id: 'app-3', date: '2025-03-20T10:00', status: 'cancelled' }),
      ],
      initialMonth: '2025-03',
    });
    expect(getBusyDays()).toEqual(['14']);

    await user.click(screen.getByRole('button', { name: 'Mois suivant' }));
    expect(getBusyDays()).toEqual(['2']);
  });

  async function setup(inputs: {
    appointments?: ReturnType<typeof createAppointment>[];
    initialMonth: string;
  }) {
    const { container } = await render(AppointmentCalendar, { inputs });
    return {
      container,
      getBusyDays: () =>
        Array.from(container.querySelectorAll('.busy')).map((day) => day.textContent),
      getWeeks: () =>
        Array.from(container.querySelectorAll('tr')).map((row) =>
          Array.from(row.children)
            .map((cell) => cell.textContent || '·')
            .join(' '),
        ),
      user: userEvent.setup(),
    };
  }
});
