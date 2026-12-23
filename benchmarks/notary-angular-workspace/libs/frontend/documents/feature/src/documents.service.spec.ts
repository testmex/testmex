import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { DocumentsService, RETRY_DELAY } from './documents.service';
import { createDocument } from './testing/documents.mother';

describe('DocumentsService', () => {
  let http: HttpTestingController;
  let service: DocumentsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(DocumentsService);
  });

  afterEach(() => http.verify());

  it('lists documents', (done) => {
    service.list().subscribe((documents) => {
      expect(documents).toEqual([createDocument()]);
      done();
    });

    http.expectOne('/api/documents').flush([createDocument()]);
  });

  it('searches documents', () => {
    service.list('vente').subscribe();

    const { request } = http.expectOne((req) => req.url === '/api/documents');
    expect(request.params.get('search')).toBe('vente');
  });

  it('encodes ids', () => {
    service.send('2024/12').subscribe();

    http.expectOne({ method: 'POST', url: '/api/documents/2024%2F12/send' }).flush(null);
  });

  it('retries with a growing delay when the server fails', fakeAsync(() => {
    const next = jest.fn();
    service.send('doc-1').subscribe({ complete: next });
    fail(503);

    tick(RETRY_DELAY - 1);
    http.expectNone('/api/documents/doc-1/send');
    tick(1);
    fail(503);

    tick(RETRY_DELAY * 2 - 1);
    http.expectNone('/api/documents/doc-1/send');
    tick(1);
    http.expectOne('/api/documents/doc-1/send').flush(null);
    expect(next).toHaveBeenCalledTimes(1);
  }));

  it('gives up after two retries', fakeAsync(() => {
    const error = jest.fn();
    service.send('doc-1').subscribe({ error });

    fail(500);
    tick(RETRY_DELAY);
    fail(500);
    tick(RETRY_DELAY * 2);
    expect(error).not.toHaveBeenCalled();
    fail(500);

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 500 }));
  }));

  it('does not retry when the request is wrong', fakeAsync(() => {
    const error = jest.fn();
    service.send('doc-1').subscribe({ error });

    fail(409);
    tick(RETRY_DELAY * 10);

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }));
  }));

  function fail(status: number) {
    http.expectOne('/api/documents/doc-1/send').flush(null, { status, statusText: 'Error' });
  }
});
