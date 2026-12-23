import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';

export const SEARCH_DELAY = 200;

@Component({
  selector: 'nt-autocomplete',
  template: `
    <input
      role="combobox"
      [attr.aria-label]="label()"
      [attr.aria-expanded]="isOpen()"
      [value]="text()"
      (input)="onInput($event)"
      (keydown)="onKeydown($event)"
    />
    @if (isOpen()) {
      <ul role="listbox">
        @for (option of options(); track option) {
          <li
            role="option"
            [attr.aria-selected]="$index === activeIndex()"
            (click)="select(option)"
          >
            {{ option }}
          </li>
        } @empty {
          <li>Aucun résultat</li>
        }
      </ul>
    }
  `,
})
export class Autocomplete {
  readonly label = input.required<string>();
  readonly options = input<string[]>([]);
  readonly searched = output<string>();
  readonly selected = output<string>();

  protected readonly activeIndex = signal(-1);
  protected readonly isOpen = signal(false);
  protected readonly text = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected onInput(event: Event) {
    const text = (event.target as HTMLInputElement).value;
    this.text.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.searched.emit(text);
      this.activeIndex.set(-1);
      this.isOpen.set(text !== '');
    }, SEARCH_DELAY);
  }

  protected onKeydown(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowDown':
        this.activeIndex.update((index) => Math.min(index + 1, this.options().length - 1));
        break;
      case 'ArrowUp':
        this.activeIndex.update((index) => Math.max(index - 1, 0));
        break;
      case 'Enter':
        if (this.isOpen() && this.activeIndex() >= 0) {
          this.select(this.options()[this.activeIndex()]);
        }
        break;
      case 'Escape':
        this.isOpen.set(false);
        break;
    }
  }

  protected select(option: string) {
    this.text.set(option);
    this.isOpen.set(false);
    this.selected.emit(option);
  }
}
