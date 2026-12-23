import {
  ChangeDetectionStrategy,
  Component,
  NgZone,
  type OnDestroy,
  type OnInit,
  inject,
} from '@angular/core';

export const INACTIVITY_DELAY = 60_000;

@Component({
  selector: 'nt-inactivity-banner',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (isVisible) {
      <p role="status">Toujours là ?</p>
      <button (click)="restart()">Oui</button>
    }
  `,
})
export class InactivityBanner implements OnInit, OnDestroy {
  protected isVisible = false;
  private readonly zone = inject(NgZone);
  private timer?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    this.restart();
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }

  protected restart() {
    this.isVisible = false;
    /* A pending timer would prevent the application from being stable. */
    this.zone.runOutsideAngular(() => {
      this.timer = setTimeout(() => (this.isVisible = true), INACTIVITY_DELAY);
    });
  }
}
