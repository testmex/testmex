import type { ComponentFixture } from '@angular/core/testing';

/** Runs change detection after each action. */
export class PageObject {
  constructor(private readonly fixture: ComponentFixture<unknown>) {}

  button(name: string): HTMLButtonElement {
    const button = this.queryButton(name);
    if (!button) {
      throw new Error(`Can't find button "${name}"`);
    }
    return button;
  }

  queryButton(name: string): HTMLButtonElement | undefined {
    return this.queryAll<HTMLButtonElement>('button').find(
      (button) => button.textContent?.trim() === name,
    );
  }

  click(name: string) {
    this.button(name).click();
    this.fixture.detectChanges();
  }

  fill(selector: string, value: string) {
    const input = this.query<HTMLInputElement>(selector);
    if (!input) {
      throw new Error(`Can't find ${selector}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    this.fixture.detectChanges();
  }

  query<T extends HTMLElement>(selector: string): T | null {
    return this.fixture.nativeElement.querySelector(selector);
  }

  queryAll<T extends HTMLElement>(selector: string): T[] {
    return Array.from(this.fixture.nativeElement.querySelectorAll(selector));
  }

  texts(selector: string): (string | undefined)[] {
    return this.queryAll(selector).map((element) => element.textContent?.trim());
  }
}
