import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { TOAST_DURATION, Toaster, ToasterOutlet } from './toaster';

describe('ToasterOutlet', () => {
  let fixture: ComponentFixture<ToasterOutlet>;
  let toaster: Toaster;

  beforeEach(() => {
    jest.useFakeTimers();
    fixture = TestBed.createComponent(ToasterOutlet);
    toaster = TestBed.inject(Toaster);
    fixture.detectChanges();
  });

  afterEach(() => jest.useRealTimers());

  it('shows toasts in order', () => {
    toaster.show('Enregistré');
    toaster.show('Envoyé');
    fixture.detectChanges();

    expect(getTexts('[role="status"]')).toEqual(['Enregistré', 'Envoyé']);
  });

  it('hides messages after a while', () => {
    toaster.show('Enregistré');
    jest.advanceTimersByTime(TOAST_DURATION - 1);
    fixture.detectChanges();
    expect(getTexts('[role="status"]')).toEqual(['Enregistré']);

    jest.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(getTexts('[role="status"]')).toEqual([]);
  });

  it('keeps errors', () => {
    toaster.show('Envoi impossible', 'error');
    jest.advanceTimersByTime(TOAST_DURATION * 10);
    fixture.detectChanges();

    expect(getTexts('[role="alert"]')).toEqual(['Envoi impossible']);
  });

  it('closes only one toast', () => {
    toaster.show('Envoi impossible', 'error');
    toaster.show('Session expirée', 'error');
    fixture.detectChanges();

    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();

    expect(getTexts('[role="alert"]')).toEqual(['Session expirée']);
  });

  function getTexts(selector: string) {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll(selector)).map(
      (element) => element.firstChild?.textContent?.trim(),
    );
  }
});
