import type { Appointment } from '../appointments.store';

export function createAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'app-1',
    title: 'Signature du compromis',
    date: '2025-03-14T10:00',
    status: 'pending',
    ...overrides,
  };
}
