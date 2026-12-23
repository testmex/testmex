import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable, retry, throwError, timer } from 'rxjs';

export interface NotaryDocument {
  id: string;
  title: string;
  status: 'draft' | 'sent' | 'signed';
  pageCount: number;
}

export const RETRY_DELAY = 1_000;

@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private readonly http = inject(HttpClient);

  list(search = ''): Observable<NotaryDocument[]> {
    return this.http.get<NotaryDocument[]>('/api/documents', { params: search ? { search } : {} });
  }

  /** Retries twice when the server fails, as sending is idempotent. */
  send(id: string): Observable<void> {
    return this.http.post<void>(`/api/documents/${encodeURIComponent(id)}/send`, null).pipe(
      retry({
        count: 2,
        delay: (error: HttpErrorResponse, attempt) =>
          error.status >= 500 ? timer(RETRY_DELAY * attempt) : throwError(() => error),
      }),
    );
  }

  create(document: Omit<NotaryDocument, 'id' | 'status'>): Observable<NotaryDocument> {
    return this.http.post<NotaryDocument>('/api/documents', document);
  }
}
