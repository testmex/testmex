import { TestBed } from '@angular/core/testing';
import { ReadingTracker } from './reading-tracker';
import { PageObject } from './testing/page-object';

describe('ReadingTracker', () => {
  const originalIntersectionObserver = globalThis.IntersectionObserver;

  afterEach(() => {
    globalThis.IntersectionObserver = originalIntersectionObserver;
  });

  it('can not be signed until the end is visible', () => {
    const { fixture, notify, page } = setup();
    expect(page.button('Signer').disabled).toBe(true);

    notify({ isIntersecting: false });
    fixture.detectChanges();

    expect(page.button('Signer').disabled).toBe(true);
    expect(page.texts('[role="note"]')).toEqual(["Lisez le document jusqu'au bout"]);
  });

  it('can be signed once read', () => {
    const { disconnect, fixture, notify, page } = setup();
    const sign = jest.fn();
    fixture.componentInstance.sign.subscribe(sign);

    notify({ isIntersecting: false }, { isIntersecting: true });
    fixture.detectChanges();
    page.click('Signer');

    expect(sign).toHaveBeenCalledTimes(1);
    expect(page.query('[role="note"]')).toBeNull();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('stops observing when destroyed', () => {
    const { disconnect, fixture } = setup();
    expect(disconnect).not.toHaveBeenCalled();

    fixture.destroy();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  function setup() {
    let callback!: IntersectionObserverCallback;
    const disconnect = jest.fn();
    const observer = { disconnect, observe: jest.fn() } as unknown as IntersectionObserver;
    globalThis.IntersectionObserver = jest.fn(function (_callback) {
      callback = _callback;
      return observer;
    }) as unknown as typeof IntersectionObserver;

    const fixture = TestBed.createComponent(ReadingTracker);
    fixture.componentRef.setInput('pages', ['Page 1', 'Page 2']);
    fixture.detectChanges();
    return {
      disconnect,
      fixture,
      notify: (...entries: { isIntersecting: boolean }[]) =>
        callback(entries as IntersectionObserverEntry[], observer),
      page: new PageObject(fixture),
    };
  }
});
