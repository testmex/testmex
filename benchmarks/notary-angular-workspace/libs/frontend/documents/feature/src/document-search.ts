import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { DocumentsService } from './documents.service';

export const SEARCH_DEBOUNCE = 300;
const MIN_LENGTH = 2;

@Component({
  selector: 'nt-document-search',
  imports: [AsyncPipe, ReactiveFormsModule],
  template: `
    <input type="search" aria-label="Rechercher" [formControl]="search" />
    @if (results$ | async; as results) {
      <ul>
        @for (result of results; track result.id) {
          <li>{{ result.title }}</li>
        }
      </ul>
    }
  `,
})
export class DocumentSearch {
  protected readonly search = new FormControl('', { nonNullable: true });
  private readonly service = inject(DocumentsService);

  protected readonly results$ = this.search.valueChanges.pipe(
    debounceTime(SEARCH_DEBOUNCE),
    map((search) => search.trim()),
    distinctUntilChanged(),
    switchMap((search) =>
      search.length < MIN_LENGTH
        ? of(null)
        : this.service.list(search).pipe(catchError(() => of([]))),
    ),
  );
}
