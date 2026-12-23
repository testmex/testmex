import { TestBed } from '@angular/core/testing';
import { AppointmentsStore, STORAGE_KEY } from './appointments.store';
import { createAppointment } from './testing/appointments.mother';

describe('AppointmentsStore', () => {
  beforeEach(() => localStorage.clear());

  it('sorts appointments by date', () => {
    const store = TestBed.inject(AppointmentsStore);

    store.set([
      createAppointment({ id: 'b', date: '2025-03-15T09:00' }),
      createAppointment({ id: 'a', date: '2025-03-14T18:00' }),
    ]);

    expect(store.visible().map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('filters by status', () => {
    const store = TestBed.inject(AppointmentsStore);
    store.set([createAppointment(), createAppointment({ id: 'app-2', status: 'confirmed' })]);

    store.filter.set('confirmed');

    expect(store.visible().map(({ id }) => id)).toEqual(['app-2']);
    expect(store.pendingCount()).toBe(1);
  });

  it('updates only one appointment', () => {
    const store = TestBed.inject(AppointmentsStore);
    store.set([createAppointment(), createAppointment({ id: 'app-2' })]);

    store.updateStatus('app-2', 'confirmed');

    expect(store.find('app-1')?.status).toBe('pending');
    expect(store.find('app-2')?.status).toBe('confirmed');
    expect(store.pendingCount()).toBe(1);
  });

  it('saves the filter', () => {
    const store = TestBed.inject(AppointmentsStore);

    store.filter.set('cancelled');
    TestBed.tick();

    expect(localStorage.getItem(STORAGE_KEY)).toBe('cancelled');
  });

  it('restores the filter', () => {
    localStorage.setItem(STORAGE_KEY, 'confirmed');

    expect(TestBed.inject(AppointmentsStore).filter()).toBe('confirmed');
  });
});
