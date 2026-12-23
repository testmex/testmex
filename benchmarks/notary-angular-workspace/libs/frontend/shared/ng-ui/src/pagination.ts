import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'nt-pagination',
  template: `
    <nav aria-label="Pagination">
      <button [disabled]="page() <= 1" (click)="goTo(page() - 1)">Précédent</button>
      @for (item of pages(); track item) {
        <button [attr.aria-current]="item === page() ? 'page' : null" (click)="goTo(item)">
          {{ item }}
        </button>
      }
      <button [disabled]="page() >= pageCount()" (click)="goTo(page() + 1)">Suivant</button>
    </nav>
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly pageCount = input.required<number>();
  readonly pageChange = output<number>();

  protected readonly pages = computed(() =>
    Array.from({ length: this.pageCount() }, (_, index) => index + 1),
  );

  protected goTo(page: number) {
    if (page !== this.page()) {
      this.pageChange.emit(page);
    }
  }
}
