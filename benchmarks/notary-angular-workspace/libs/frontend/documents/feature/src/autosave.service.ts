import { Injectable, type OnDestroy } from '@angular/core';
import { BehaviorSubject, type Observable, Subject, auditTime, exhaustMap, takeUntil } from 'rxjs';

export const AUTOSAVE_INTERVAL = 5_000;

@Injectable()
export class Autosave implements OnDestroy {
  readonly isDirty$ = new BehaviorSubject(false);
  private readonly changes$ = new Subject<string>();
  private readonly destroyed$ = new Subject<void>();

  start(save: (content: string) => Observable<unknown>) {
    this.changes$
      .pipe(
        auditTime(AUTOSAVE_INTERVAL),
        exhaustMap((content) => save(content)),
        takeUntil(this.destroyed$),
      )
      .subscribe(() => this.isDirty$.next(false));
  }

  change(content: string) {
    this.isDirty$.next(true);
    this.changes$.next(content);
  }

  ngOnDestroy() {
    this.destroyed$.next();
  }
}
