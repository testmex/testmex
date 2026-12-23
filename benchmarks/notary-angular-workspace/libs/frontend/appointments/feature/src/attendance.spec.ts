import { TestBed } from '@angular/core/testing';
import { Attendance, type AttendanceEvent, AttendanceSocket } from './attendance';

describe('Attendance', () => {
  it('shows who joins', () => {
    const { emit, getNames, getStatus } = setup();
    expect(getStatus()).toBe('0 présent(s)');

    emit({ name: 'Camille' });
    emit({ name: 'Alex' });

    expect(getNames()).toEqual(['Camille', 'Alex']);
    expect(getStatus()).toBe('2 présent(s)');
  });

  it('removes who leaves', () => {
    const { emit, getNames } = setup();
    emit({ name: 'Camille' });
    emit({ name: 'Alex' });

    emit({ name: 'Camille', type: 'left' });

    expect(getNames()).toEqual(['Alex']);
  });

  it('counts people once', () => {
    const { emit, getStatus } = setup();

    emit({ name: 'Camille' });
    emit({ name: 'Camille' });

    expect(getStatus()).toBe('1 présent(s)');
  });

  it('ignores other appointments', () => {
    const { emit, getNames, getStatus } = setup();

    emit({ appointmentId: 'app-2', name: 'Camille' });

    expect(getNames()).toEqual([]);
    expect(getStatus()).toBe('0 présent(s)');
  });

  it('stops listening when destroyed', () => {
    const { fixture, socket } = setup();
    expect(socket.events$.observed).toBe(true);

    fixture.destroy();

    expect(socket.events$.observed).toBe(false);
  });

  function setup() {
    const socket = TestBed.inject(AttendanceSocket);
    const fixture = TestBed.createComponent(Attendance);
    fixture.componentRef.setInput('appointmentId', 'app-1');
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    return {
      emit: (event: Partial<AttendanceEvent>) => {
        socket.events$.next({ appointmentId: 'app-1', name: 'Alex', type: 'joined', ...event });
        fixture.detectChanges();
      },
      fixture,
      getNames: () => Array.from(element.querySelectorAll('li')).map((item) => item.textContent),
      getStatus: () => element.querySelector('[role="status"]')?.textContent,
      socket,
    };
  }
});
