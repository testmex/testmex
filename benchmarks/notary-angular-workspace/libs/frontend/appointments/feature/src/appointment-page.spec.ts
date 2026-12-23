import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AppointmentPage, appointmentsRoutes } from './appointment-page';
import { AppointmentsStore } from './appointments.store';
import { SlotPicker } from './slot-picker';
import { createAppointment } from './testing/appointments.mother';

@Component({ selector: 'nt-slot-picker', template: 'Créneaux du {{ day() }}' })
class SlotPickerStub {
  readonly day = input.required<string>();
  readonly booked = output<void>();
}

describe('AppointmentPage', () => {
  it('shows the appointment of the URL', async () => {
    const { getTitle, harness } = await setup('/appointments/app-1');
    expect(getTitle()).toBe('Signature du compromis');

    await harness.navigateByUrl('/appointments/app-2');
    expect(getTitle()).toBe('Remise des clés');
  });

  it('tells when the appointment does not exist', async () => {
    const { getTitle } = await setup('/appointments/unknown');

    expect(getTitle()).toBe('Rendez-vous introuvable');
  });

  it('navigates from the list and back', async () => {
    const { clickLink, getTitle, router } = await setup('/appointments');

    await clickLink('Remise des clés');
    expect(router.url).toBe('/appointments/app-2');
    expect(getTitle()).toBe('Remise des clés');

    await clickLink('Retour');
    expect(router.url).toBe('/appointments');
  });

  it('confirms once a slot is booked', async () => {
    const { harness, store } = await setup('/appointments/app-1');
    const slotPicker = harness.routeDebugElement!.query(By.directive(SlotPickerStub));
    expect(slotPicker.nativeElement).toHaveTextContent('Créneaux du 2025-03-14');

    slotPicker.triggerEventHandler('booked');
    harness.detectChanges();

    expect(store.find('app-1')?.status).toBe('confirmed');
    expect(harness.routeDebugElement!.query(By.directive(SlotPickerStub))).toBeNull();
  });

  it('asks for a confirmation before cancelling', async () => {
    const { getButton, harness, store } = await setup('/appointments/app-2');

    getButton()!.click();
    harness.detectChanges();
    expect(store.find('app-2')?.status).toBe('confirmed');
    expect(harness.routeNativeElement).not.toHaveClass('cancelled');

    getButton()!.click();
    harness.detectChanges();
    expect(store.find('app-2')?.status).toBe('cancelled');
    expect(harness.routeNativeElement).toHaveClass('cancelled');
    expect(getButton()).toBeNull();
  });

  async function setup(url: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter(appointmentsRoutes, withComponentInputBinding())],
    });
    TestBed.overrideComponent(AppointmentPage, {
      remove: { imports: [SlotPicker] },
      add: { imports: [SlotPickerStub] },
    });
    const store = TestBed.inject(AppointmentsStore);
    store.set([
      createAppointment(),
      createAppointment({ id: 'app-2', title: 'Remise des clés', status: 'confirmed' }),
    ]);
    const harness = await RouterTestingHarness.create(url);
    const query = <T extends HTMLElement>(selector: string) =>
      harness.routeNativeElement!.querySelector<T>(selector);
    return {
      clickLink: async (name: string) => {
        const links = harness.routeNativeElement!.querySelectorAll('a');
        Array.from(links)
          .find((link) => link.textContent === name)!
          .click();
        await harness.fixture.whenStable();
      },
      getButton: () => query<HTMLButtonElement>('button'),
      getTitle: () => query('h1')?.textContent,
      harness,
      router: TestBed.inject(Router),
      store,
    };
  }
});
