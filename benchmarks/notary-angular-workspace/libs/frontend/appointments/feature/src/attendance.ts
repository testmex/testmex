import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  Injectable,
  type OnInit,
  inject,
  input,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';

export interface AttendanceEvent {
  appointmentId: string;
  name: string;
  type: 'joined' | 'left';
}

@Injectable({ providedIn: 'root' })
export class AttendanceSocket {
  readonly events$ = new Subject<AttendanceEvent>();
}

@Component({
  selector: 'nt-attendance',
  template: `
    <p role="status">{{ names.length }} présent(s)</p>
    <ul>
      @for (name of names; track name) {
        <li>{{ name }}</li>
      }
    </ul>
  `,
})
export class Attendance implements OnInit {
  readonly appointmentId = input.required<string>();

  protected names: string[] = [];
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly socket = inject(AttendanceSocket);

  ngOnInit() {
    this.socket.events$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event.appointmentId !== this.appointmentId()) {
        return;
      }
      this.names = this.names.filter((name) => name !== event.name);
      if (event.type === 'joined') {
        this.names = [...this.names, event.name];
      }
      this.changeDetectorRef.markForCheck();
    });
  }
}
