import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';

export const CONFIRM_DURATION = 3_000;

@Component({
  selector: 'nt-confirm-button',
  template: `
    <button [disabled]="disabled()" (click)="onClick()">
      {{ isArmed() ? 'Confirmer ?' : label() }}
    </button>
  `,
})
export class ConfirmButton {
  readonly disabled = input(false);
  readonly label = input.required<string>();
  readonly confirmed = output<void>();

  protected readonly isArmed = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected onClick() {
    clearTimeout(this.timer);
    if (this.isArmed()) {
      this.isArmed.set(false);
      this.confirmed.emit();
      return;
    }
    this.isArmed.set(true);
    this.timer = setTimeout(() => this.isArmed.set(false), CONFIRM_DURATION);
  }
}
