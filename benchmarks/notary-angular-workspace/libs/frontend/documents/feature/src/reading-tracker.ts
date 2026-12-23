import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  type OnDestroy,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

/** The document can be signed once its last page was seen. */
@Component({
  selector: 'nt-reading-tracker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (page of pages(); track page) {
      <section>{{ page }}</section>
    }
    <div #end></div>
    <button [disabled]="!isRead" (click)="sign.emit()">Signer</button>
    @if (!isRead) {
      <p role="note">Lisez le document jusqu'au bout</p>
    }
  `,
})
export class ReadingTracker implements AfterViewInit, OnDestroy {
  readonly pages = input.required<string[]>();
  readonly sign = output<void>();

  protected isRead = false;
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly end = viewChild.required<ElementRef<HTMLElement>>('end');
  private observer?: IntersectionObserver;

  ngAfterViewInit() {
    this.observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        this.isRead = true;
        this.changeDetectorRef.markForCheck();
        this.observer?.disconnect();
      }
    });
    this.observer.observe(this.end().nativeElement);
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }
}
