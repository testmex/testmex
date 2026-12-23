import { Directive, ElementRef, inject, output } from '@angular/core';

@Directive({
  selector: '[ntClickOutside]',
  host: { '(document:click)': 'onClick($event)' },
})
export class ClickOutside {
  readonly ntClickOutside = output<void>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected onClick(event: Event) {
    if (event.target instanceof Node && !this.host.contains(event.target)) {
      this.ntClickOutside.emit();
    }
  }
}
