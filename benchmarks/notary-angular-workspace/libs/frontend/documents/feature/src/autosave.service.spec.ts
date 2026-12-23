import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Subject, delay, of } from 'rxjs';
import { AUTOSAVE_INTERVAL, Autosave } from './autosave.service';

describe('Autosave', () => {
  let autosave: Autosave;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [Autosave] });
    autosave = TestBed.inject(Autosave);
  });

  it('saves the last content at the end of the interval', fakeAsync(() => {
    const save = jest.fn(() => of(null));
    autosave.start(save);

    autosave.change('a');
    tick(AUTOSAVE_INTERVAL - 1);
    autosave.change('ab');
    expect(save).not.toHaveBeenCalled();
    tick(1);

    expect(save.mock.calls).toEqual([['ab']]);
  }));

  it('is dirty until saved', fakeAsync(() => {
    autosave.start(() => of(null).pipe(delay(200)));
    expect(autosave.isDirty$.value).toBe(false);

    autosave.change('a');
    tick(AUTOSAVE_INTERVAL + 199);
    expect(autosave.isDirty$.value).toBe(true);

    tick(1);
    expect(autosave.isDirty$.value).toBe(false);
  }));

  it('does not save twice at the same time', fakeAsync(() => {
    const save = jest.fn(() => new Subject());
    autosave.start(save);

    autosave.change('a');
    tick(AUTOSAVE_INTERVAL);
    autosave.change('b');
    tick(AUTOSAVE_INTERVAL);

    expect(save).toHaveBeenCalledTimes(1);
  }));

  it('stops when destroyed', fakeAsync(() => {
    const save = jest.fn(() => of(null));
    autosave.start(save);
    autosave.change('a');

    TestBed.resetTestingModule();
    tick(AUTOSAVE_INTERVAL);

    expect(save).not.toHaveBeenCalled();
  }));
});
