import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { DocumentsService } from './documents.service';

/** Only documents that were sent can be signed. */
export const signGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  return inject(DocumentsService)
    .list()
    .pipe(
      map((documents) => documents.find(({ id }) => id === route.paramMap.get('id'))),
      map((document) => document?.status === 'sent' || router.parseUrl('/documents')),
      catchError(() => of(router.parseUrl('/error'))),
    );
};
