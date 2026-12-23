import { Directive, ElementRef, type OnDestroy, inject, input } from '@angular/core';

export const TOOLTIP_DELAY = 300;

@Directive({
  selector: '[ntTooltip]',
  host: {
    '(mouseenter)': 'scheduleShow()',
    '(focus)': 'show()',
    '(mouseleave)': 'hide()',
    '(blur)': 'hide()',
  },
})
export class Tooltip implements OnDestroy {
  readonly ntTooltip = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private element?: HTMLElement;
  private timer?: ReturnType<typeof setTimeout>;

  ngOnDestroy() {
    this.hide();
  }

  protected scheduleShow() {
    this.timer = setTimeout(() => this.show(), TOOLTIP_DELAY);
  }

  protected show() {
    if (this.element || this.ntTooltip() === '') {
      return;
    }
    this.element = document.createElement('div');
    this.element.setAttribute('role', 'tooltip');
    this.element.textContent = this.ntTooltip();
    const { bottom, left } = this.host.getBoundingClientRect();
    Object.assign(this.element.style, { position: 'fixed', top: `${bottom}px`, left: `${left}px` });
    document.body.append(this.element);
  }

  protected hide() {
    clearTimeout(this.timer);
    this.element?.remove();
    this.element = undefined;
  }
}
