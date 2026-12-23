import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TOOLTIP_DELAY, Tooltip } from './tooltip.directive';

@Component({
  imports: [Tooltip],
  template: `<button [ntTooltip]="text()">Aide</button>`,
})
class Host {
  readonly text = signal('Montant hors taxes');
}

describe('Tooltip', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows after a delay', () => {
    const { button } = setup();

    button.triggerEventHandler('mouseenter');
    jest.advanceTimersByTime(TOOLTIP_DELAY - 1);
    expect(getTooltip()).toBeNull();

    jest.advanceTimersByTime(1);
    expect(getTooltip()).toHaveTextContent('Montant hors taxes');
  });

  it('does not show when leaving before the delay', () => {
    const { button } = setup();

    button.triggerEventHandler('mouseenter');
    jest.advanceTimersByTime(TOOLTIP_DELAY - 1);
    button.triggerEventHandler('mouseleave');
    jest.advanceTimersByTime(TOOLTIP_DELAY);

    expect(getTooltip()).toBeNull();
  });

  it('shows immediately on focus', () => {
    const { button } = setup();

    button.triggerEventHandler('focus');
    expect(getTooltip()).toBeInTheDocument();

    button.triggerEventHandler('blur');
    expect(getTooltip()).toBeNull();
  });

  it('shows nothing without text', () => {
    const { button, fixture } = setup();
    fixture.componentInstance.text.set('');
    fixture.detectChanges();

    button.triggerEventHandler('focus');

    expect(getTooltip()).toBeNull();
  });

  it('disappears with its host', () => {
    const { button, fixture } = setup();
    button.triggerEventHandler('focus');

    fixture.destroy();

    expect(getTooltip()).toBeNull();
  });

  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { button: fixture.debugElement.query(By.directive(Tooltip)), fixture };
  }

  function getTooltip() {
    return document.querySelector('[role="tooltip"]');
  }
});
