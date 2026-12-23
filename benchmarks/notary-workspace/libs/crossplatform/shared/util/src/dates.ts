const DAY = 24 * 60 * 60 * 1000;
const FIXED_HOLIDAYS = ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'];

export function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY);
}

export function isBusinessDay(date: Date): boolean {
  const day = date.getUTCDay();
  return day !== 0 && day !== 6 && !FIXED_HOLIDAYS.includes(toIsoDay(date).slice(5));
}

/** A legal deadline that ends on a day off is extended to the next business day. */
export function getDeadline(start: Date, days: number): Date {
  let deadline = addDays(start, days);
  while (!isBusinessDay(deadline)) {
    deadline = addDays(deadline, 1);
  }
  return deadline;
}

export function daysUntil(date: Date): number {
  return Math.ceil((date.getTime() - Date.now()) / DAY);
}
