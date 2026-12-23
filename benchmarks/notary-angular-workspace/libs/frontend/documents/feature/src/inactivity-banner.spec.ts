import { TestBed } from '@angular/core/testing';
import { INACTIVITY_DELAY, InactivityBanner } from './inactivity-banner';
import { PageObject } from './testing/page-object';

describe('InactivityBanner', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows up after a while', () => {
    const { advance, page } = setup();

    advance(INACTIVITY_DELAY - 1);
    expect(page.query('[role="status"]')).toBeNull();

    advance(1);
    expect(page.texts('[role="status"]')).toEqual(['Toujours là ?']);
  });

  it('comes back after being dismissed', () => {
    const { advance, page } = setup();
    advance(INACTIVITY_DELAY);

    page.click('Oui');
    expect(page.query('[role="status"]')).toBeNull();

    advance(INACTIVITY_DELAY);
    expect(page.query('[role="status"]')).not.toBeNull();
  });

  function setup() {
    const fixture = TestBed.createComponent(InactivityBanner);
    fixture.detectChanges();
    return {
      advance: (duration: number) => {
        jest.advanceTimersByTime(duration);
        fixture.detectChanges();
      },
      page: new PageObject(fixture),
    };
  }
});
