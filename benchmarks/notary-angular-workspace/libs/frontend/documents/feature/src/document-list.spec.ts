import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DocumentList } from './document-list';
import { createDocument } from './testing/documents.mother';
import { PageObject } from './testing/page-object';

describe('DocumentList', () => {
  it('shows documents once loaded', () => {
    const { fixture, http, page } = setup();
    expect(page.texts('[role="status"]')).toEqual(['Chargement…']);

    http
      .expectOne('/api/documents')
      .flush([createDocument(), createDocument({ id: 'doc-2', title: 'Mandat' })]);
    fixture.detectChanges();

    expect(page.texts('h3')).toEqual(['Compromis', 'Mandat']);
    expect(page.query('[role="status"]')).toBeNull();
  });

  it('tells when there are no documents', () => {
    const { fixture, http, page } = setup();
    expect(page.texts('p')).not.toContain('Aucun document');

    http.expectOne('/api/documents').flush([]);
    fixture.detectChanges();

    expect(page.texts('p')).toEqual(['Aucun document']);
  });

  it('retries', () => {
    const { fixture, http, page } = setup();
    http.expectOne('/api/documents').flush(null, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(page.texts('[role="alert"]')).toEqual(['Impossible de charger les documents']);

    page.click('Réessayer');
    expect(page.query('[role="alert"]')).toBeNull();
    http.expectOne('/api/documents').flush([createDocument()]);
    fixture.detectChanges();

    expect(page.texts('h3')).toEqual(['Compromis']);
  });

  it('waits for the server before marking a document as sent', () => {
    const { fixture, http, page } = setup();
    http.expectOne('/api/documents').flush([createDocument()]);
    fixture.detectChanges();

    page.click('Envoyer');
    const request = http.expectOne('/api/documents/doc-1/send');
    expect(page.texts('article p')).toEqual(['Brouillon']);

    request.flush(null);
    fixture.detectChanges();
    expect(page.texts('article p')).toEqual(['Envoyé']);
  });

  it('keeps the draft when sending fails', () => {
    const { fixture, http, page } = setup();
    http.expectOne('/api/documents').flush([createDocument()]);
    fixture.detectChanges();

    page.click('Envoyer');
    http
      .expectOne('/api/documents/doc-1/send')
      .flush(null, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(page.texts('article p')).toEqual(['Brouillon']);
    expect(page.button('Envoyer').disabled).toBe(false);
    expect(page.texts('[role="alert"]')).toEqual(["L'envoi a échoué"]);
  });

  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(DocumentList);
    fixture.detectChanges();
    return { fixture, http: TestBed.inject(HttpTestingController), page: new PageObject(fixture) };
  }
});
