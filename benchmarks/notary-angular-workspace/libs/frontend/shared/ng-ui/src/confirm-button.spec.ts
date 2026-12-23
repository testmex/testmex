import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { CONFIRM_DURATION, ConfirmButton } from './confirm-button';

describe('ConfirmButton', () => {
  let fixture: ComponentFixture<ConfirmButton>;
  let confirmed: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    fixture = TestBed.createComponent(ConfirmButton);
    fixture.componentRef.setInput('label', 'Supprimer');
    confirmed = jest.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('asks for a confirmation', () => {
    click();

    expect(getButton().textContent?.trim()).toBe('Confirmer ?');
    expect(confirmed).not.toHaveBeenCalled();
  });

  it('confirms on the second click', () => {
    click();
    click();

    expect(confirmed).toHaveBeenCalledTimes(1);
    expect(getButton().textContent?.trim()).toBe('Supprimer');
  });

  it('keeps asking until the delay is over', () => {
    click();

    jest.advanceTimersByTime(CONFIRM_DURATION - 1);
    fixture.detectChanges();
    expect(getButton().textContent?.trim()).toBe('Confirmer ?');

    jest.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(getButton().textContent?.trim()).toBe('Supprimer');
  });

  it('does not confirm when the second click comes too late', () => {
    click();
    jest.advanceTimersByTime(CONFIRM_DURATION);
    click();

    expect(confirmed).not.toHaveBeenCalled();
  });

  it('can be disabled', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    click();

    expect(getButton().disabled).toBe(true);
    expect(getButton().textContent?.trim()).toBe('Supprimer');
  });

  it('stops its timer when destroyed', () => {
    click();
    fixture.destroy();

    expect(jest.getTimerCount()).toBe(0);
  });

  function getButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button');
  }

  function click() {
    getButton().click();
    fixture.detectChanges();
  }
});
