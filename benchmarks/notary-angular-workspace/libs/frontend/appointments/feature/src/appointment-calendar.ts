import { Component, computed, input, linkedSignal } from '@angular/core';
import type { Appointment } from './appointments.store';

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

@Component({
  selector: 'nt-appointment-calendar',
  templateUrl: './appointment-calendar.html',
  styleUrl: './appointment-calendar.css',
})
export class AppointmentCalendar {
  readonly appointments = input<Appointment[]>([]);
  readonly initialMonth = input.required<string>();

  private readonly month = linkedSignal(() => {
    const [year, month] = this.initialMonth().split('-').map(Number);
    return { year, month: month - 1 };
  });

  protected readonly label = computed(() => `${MONTHS[this.month().month]} ${this.month().year}`);

  protected readonly busyDays = computed(() => {
    const { month, year } = this.month();
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    return new Set(
      this.appointments()
        .filter(({ date, status }) => date.startsWith(prefix) && status !== 'cancelled')
        .map(({ date }) => Number(date.slice(8, 10))),
    );
  });

  /** Weeks start on Monday. */
  protected readonly weeks = computed(() => {
    const { month, year } = this.month();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const dayCount = new Date(year, month + 1, 0).getDate();
    const weeks: (number | null)[][] = [];
    for (let day = 1 - offset; day <= dayCount; day += 7) {
      weeks.push(
        Array.from({ length: 7 }, (_, index) =>
          day + index >= 1 && day + index <= dayCount ? day + index : null,
        ),
      );
    }
    return weeks;
  });

  protected move(offset: number) {
    this.month.update(({ month, year }) => {
      const date = new Date(year, month + offset, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  }
}
