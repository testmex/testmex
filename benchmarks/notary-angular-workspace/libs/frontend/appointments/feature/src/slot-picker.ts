import { Component, effect, input, output, signal } from '@angular/core';
import { type Slot, bookSlot, fetchSlots } from './slots.api';

@Component({
  selector: 'nt-slot-picker',
  template: `
    @for (slot of slots(); track slot.id) {
      <button [disabled]="bookingId() !== null" (click)="book(slot)">{{ slot.time }}</button>
    } @empty {
      <p>Aucun créneau</p>
    }
    @if (hasFailed()) {
      <p role="alert">Ce créneau n'est plus disponible</p>
    }
  `,
})
export class SlotPicker {
  readonly day = input.required<string>();
  readonly booked = output<Slot>();

  protected readonly bookingId = signal<string | null>(null);
  protected readonly hasFailed = signal(false);
  protected readonly slots = signal<Slot[]>([]);

  constructor() {
    effect((onCleanup) => {
      let isStale = false;
      onCleanup(() => (isStale = true));
      void fetchSlots(this.day()).then((slots) => {
        if (!isStale) {
          this.slots.set(slots);
        }
      });
    });
  }

  protected async book(slot: Slot) {
    this.bookingId.set(slot.id);
    this.hasFailed.set(false);
    try {
      await bookSlot(slot.id);
      this.booked.emit(slot);
    } catch {
      this.hasFailed.set(true);
      this.slots.update((slots) => slots.filter(({ id }) => id !== slot.id));
    }
    this.bookingId.set(null);
  }
}
