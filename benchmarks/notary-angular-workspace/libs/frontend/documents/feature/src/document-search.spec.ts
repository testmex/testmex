import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { SEARCH_DEBOUNCE, DocumentSearch } from './document-search';
import { DocumentsService, type NotaryDocument } from './documents.service';
import { createDocument } from './testing/documents.mother';
import { PageObject } from './testing/page-object';

describe('DocumentSearch', () => {
  it('waits for the user to stop typing', fakeAsync(() => {
    const { list, search } = setup();

    search('ve');
    tick(SEARCH_DEBOUNCE - 1);
    search('vente');
    tick(SEARCH_DEBOUNCE - 1);
    expect(list).not.toHaveBeenCalled();

    tick(1);
    expect(list.mock.calls).toEqual([['vente']]);
  }));

  it('shows results', fakeAsync(() => {
    const { fixture, list, page, search } = setup();
    list.mockReturnValue(of([createDocument({ title: 'Acte de vente' })]));

    search('vente');
    tick(SEARCH_DEBOUNCE);
    fixture.detectChanges();

    expect(page.texts('li')).toEqual(['Acte de vente']);
  }));

  it('ignores short searches', fakeAsync(() => {
    const { fixture, list, page, search } = setup();

    search(' v ');
    tick(SEARCH_DEBOUNCE);
    fixture.detectChanges();

    expect(list).not.toHaveBeenCalled();
    expect(page.query('ul')).toBeNull();
  }));

  it('does not search the same text twice', fakeAsync(() => {
    const { list, search } = setup();
    search('vente');
    tick(SEARCH_DEBOUNCE);

    search('vente ');
    tick(SEARCH_DEBOUNCE);

    expect(list).toHaveBeenCalledTimes(1);
  }));

  it('ignores results of previous searches', fakeAsync(() => {
    const { fixture, list, page, search } = setup();
    const first = new Subject<NotaryDocument[]>();
    const second = new Subject<NotaryDocument[]>();
    list.mockReturnValueOnce(first).mockReturnValueOnce(second);

    search('vente');
    tick(SEARCH_DEBOUNCE);
    search('mandat');
    tick(SEARCH_DEBOUNCE);
    second.next([createDocument({ title: 'Mandat' })]);
    first.next([createDocument({ title: 'Acte de vente' })]);
    fixture.detectChanges();

    expect(page.texts('li')).toEqual(['Mandat']);
  }));

  it('keeps working after an error', fakeAsync(() => {
    const { fixture, list, page, search } = setup();
    list.mockReturnValueOnce(throwError(() => new Error('💥')));
    search('vente');
    tick(SEARCH_DEBOUNCE);
    fixture.detectChanges();
    expect(page.texts('li')).toEqual([]);

    list.mockReturnValueOnce(of([createDocument({ title: 'Mandat' })]));
    search('mandat');
    tick(SEARCH_DEBOUNCE);
    fixture.detectChanges();

    expect(page.texts('li')).toEqual(['Mandat']);
  }));

  function setup() {
    const list = jest.fn<ReturnType<DocumentsService['list']>, [string?]>(() => NEVER);
    TestBed.configureTestingModule({
      providers: [{ provide: DocumentsService, useValue: { list } }],
    });
    const fixture = TestBed.createComponent(DocumentSearch);
    fixture.detectChanges();
    const page = new PageObject(fixture);
    return { fixture, list, page, search: (text: string) => page.fill('input', text) };
  }
});
