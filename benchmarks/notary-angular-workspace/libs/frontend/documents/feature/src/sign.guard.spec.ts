import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
  UrlTree,
  convertToParamMap,
} from '@angular/router';
import { type Observable, firstValueFrom, of, throwError } from 'rxjs';
import { DocumentsService, type NotaryDocument } from './documents.service';
import { signGuard } from './sign.guard';
import { createDocument } from './testing/documents.mother';

describe('signGuard', () => {
  it('accepts documents that were sent', async () => {
    await expect(activate(of([createDocument({ status: 'sent' })]))).resolves.toBe(true);
  });

  it.each(['draft', 'signed'] as const)('redirects to documents when %s', async (status) => {
    await expect(activate(of([createDocument({ status })]))).resolves.toBe('/documents');
  });

  it('redirects to documents when unknown', async () => {
    await expect(activate(of([createDocument({ id: 'doc-2', status: 'sent' })]))).resolves.toBe(
      '/documents',
    );
  });

  it('redirects to the error page', async () => {
    await expect(activate(throwError(() => new Error('💥')))).resolves.toBe('/error');
  });

  async function activate(documents$: Observable<NotaryDocument[]>) {
    TestBed.configureTestingModule({
      providers: [{ provide: DocumentsService, useValue: { list: () => documents$ } }],
    });
    const route = { paramMap: convertToParamMap({ id: 'doc-1' }) } as ActivatedRouteSnapshot;
    const result = await firstValueFrom(
      TestBed.runInInjectionContext(
        () => signGuard(route, {} as RouterStateSnapshot) as Observable<boolean | UrlTree>,
      ),
    );
    return result instanceof UrlTree ? result.toString() : result;
  }
});
