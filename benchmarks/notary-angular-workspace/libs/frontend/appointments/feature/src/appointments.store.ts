import { Injectable, computed, effect, signal } from '@angular/core';

export interface Appointment {
  id: string;
  title: string;
  date: string;
  status: 'pending' | 'confirmed' | 'cancelled';
}

export const STORAGE_KEY = 'notary:appointments:filter';

export type Filter = Appointment['status'] | 'all';

@Injectable({ providedIn: 'root' })
export class AppointmentsStore {
  readonly filter = signal<Filter>((localStorage.getItem(STORAGE_KEY) as Filter | null) ?? 'all');
  private readonly appointments = signal<Appointment[]>([]);

  readonly visible = computed(() =>
    this.appointments()
      .filter(({ status }) => this.filter() === 'all' || status === this.filter())
      .sort((a, b) => a.date.localeCompare(b.date)),
  );
  readonly pendingCount = computed(
    () => this.appointments().filter(({ status }) => status === 'pending').length,
  );

  constructor() {
    effect(() => localStorage.setItem(STORAGE_KEY, this.filter()));
  }

  set(appointments: Appointment[]) {
    this.appointments.set(appointments);
  }

  find(id: string): Appointment | undefined {
    return this.appointments().find((appointment) => appointment.id === id);
  }

  updateStatus(id: string, status: Appointment['status']) {
    this.appointments.update((appointments) =>
      appointments.map((appointment) =>
        appointment.id === id ? { ...appointment, status } : appointment,
      ),
    );
  }
}
