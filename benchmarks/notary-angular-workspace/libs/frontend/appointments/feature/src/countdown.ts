import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';

@Component({
  selector: 'nt-countdown',
  template: `<time role="timer" [class.urgent]="isUrgent()">{{ label() }}</time>`,
})
export class Countdown {
  readonly until = input.required<Date>();
  readonly ended = output<void>();

  private readonly now = signal(Date.now());
  private readonly seconds = computed(() =>
    Math.max(0, Math.ceil((this.until().getTime() - this.now()) / 1_000)),
  );
  protected readonly isUrgent = computed(() => this.seconds() <= 60);
  protected readonly label = computed(() => {
    const seconds = this.seconds();
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });

  constructor() {
    const interval = setInterval(() => {
      this.now.set(Date.now());
      if (this.seconds() === 0) {
        clearInterval(interval);
        this.ended.emit();
      }
    }, 1_000);
    inject(DestroyRef).onDestroy(() => clearInterval(interval));
  }
}
