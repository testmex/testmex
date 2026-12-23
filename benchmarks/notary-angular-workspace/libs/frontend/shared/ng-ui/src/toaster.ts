import { ChangeDetectorRef, Component, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';

export const TOAST_DURATION = 5_000;

export interface Toast {
  id: number;
  level: 'info' | 'error';
  text: string;
}

@Injectable({ providedIn: 'root' })
export class Toaster {
  readonly toasts$ = new Subject<Toast>();
  private nextId = 1;

  show(text: string, level: Toast['level'] = 'info') {
    this.toasts$.next({ id: this.nextId++, level, text });
  }
}

/** Errors stay until the user closes them. */
@Component({
  selector: 'nt-toaster',
  template: `
    @for (toast of toasts; track toast.id) {
      <div [attr.role]="toast.level === 'error' ? 'alert' : 'status'">
        {{ toast.text }}
        <button (click)="close(toast.id)">Fermer</button>
      </div>
    }
  `,
})
export class ToasterOutlet {
  protected toasts: Toast[] = [];
  private readonly changeDetectorRef = inject(ChangeDetectorRef);

  constructor() {
    inject(Toaster)
      .toasts$.pipe(takeUntilDestroyed())
      .subscribe((toast) => {
        this.toasts = [...this.toasts, toast];
        this.changeDetectorRef.markForCheck();
        if (toast.level === 'info') {
          setTimeout(() => this.close(toast.id), TOAST_DURATION);
        }
      });
  }

  protected close(id: number) {
    this.toasts = this.toasts.filter((toast) => toast.id !== id);
    this.changeDetectorRef.markForCheck();
  }
}
