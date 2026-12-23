import { TestBed } from '@angular/core/testing';
import { Countdown } from './countdown';

describe('Countdown', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2025-03-14T10:00:00') });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('counts down', () => {
    const { advance, getTimer } = setup('2025-03-14T10:02:00');
    expect(getTimer().textContent).toBe('2:00');

    advance(1_000);
    expect(getTimer().textContent).toBe('1:59');

    advance(54_000);
    expect(getTimer().textContent).toBe('1:05');
  });

  it('becomes urgent during the last minute', () => {
    const { advance, getTimer } = setup('2025-03-14T10:01:01');
    expect(getTimer().classList).not.toContain('urgent');

    advance(1_000);

    expect(getTimer().classList).toContain('urgent');
  });

  it('ends once', () => {
    const { advance, ended, getTimer } = setup('2025-03-14T10:00:03');

    advance(2_999);
    expect(ended).not.toHaveBeenCalled();

    advance(10_001);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(getTimer().textContent).toBe('0:00');
    expect(jest.getTimerCount()).toBe(0);
  });

  function setup(until: string) {
    const fixture = TestBed.createComponent(Countdown);
    const ended = jest.fn();
    fixture.componentRef.setInput('until', new Date(until));
    fixture.componentInstance.ended.subscribe(ended);
    fixture.detectChanges();
    return {
      advance: (duration: number) => {
        jest.advanceTimersByTime(duration);
        fixture.detectChanges();
      },
      ended,
      getTimer: (): HTMLElement => fixture.nativeElement.querySelector('[role="timer"]'),
    };
  }
});
