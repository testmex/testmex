import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, type Routes } from '@angular/router';
import { ConfirmButton } from '@notary/shared-ng-ui';
import { AppointmentsStore } from './appointments.store';
import { SlotPicker } from './slot-picker';

@Component({
  selector: 'nt-appointment-page',
  imports: [ConfirmButton, RouterLink, SlotPicker],
  host: { '[class.cancelled]': "appointment()?.status === 'cancelled'" },
  template: `
    <a routerLink="/appointments">Retour</a>
    @if (appointment(); as appointment) {
      <h1>{{ appointment.title }}</h1>
      @if (appointment.status === 'pending') {
        <nt-slot-picker
          [day]="appointment.date.slice(0, 10)"
          (booked)="store.updateStatus(appointment.id, 'confirmed')"
        />
      }
      @if (appointment.status !== 'cancelled') {
        <nt-confirm-button
          label="Annuler"
          (confirmed)="store.updateStatus(appointment.id, 'cancelled')"
        />
      }
    } @else {
      <h1>Rendez-vous introuvable</h1>
    }
  `,
})
export class AppointmentPage {
  readonly id = input.required<string>();
  protected readonly store = inject(AppointmentsStore);
  protected readonly appointment = computed(() => this.store.find(this.id()));
}

@Component({
  imports: [RouterLink],
  template: `
    <h1>Rendez-vous</h1>
    @for (appointment of store.visible(); track appointment.id) {
      <a [routerLink]="['/appointments', appointment.id]">{{ appointment.title }}</a>
    }
  `,
})
export class AppointmentsPage {
  protected readonly store = inject(AppointmentsStore);
}

export const appointmentsRoutes: Routes = [
  { path: 'appointments', component: AppointmentsPage },
  { path: 'appointments/:id', component: AppointmentPage },
];
