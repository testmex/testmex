import { Component, input, model } from '@angular/core';

@Component({
  selector: 'nt-accordion',
  template: `
    <button [attr.aria-expanded]="isOpen()" (click)="isOpen.set(!isOpen())">{{ title() }}</button>
    @if (isOpen()) {
      <div role="region" [attr.aria-label]="title()"><ng-content /></div>
    }
  `,
})
export class Accordion {
  readonly isOpen = model(false);
  readonly title = input.required<string>();
}
