import { describe, expect, it } from 'vitest';
import { inspectFile } from '../testing';
import { browserModeRenderHeuristic } from './browser-mode-render.heuristic';

describe('browserModeRenderHeuristic', () => {
  it('finds Testing Library renderers', async () => {
    expect(
      await inspectFile(
        browserModeRenderHeuristic,
        `\
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';
import { within } from '@testing-library/dom';
`,
      ),
    ).toEqual([
      '1: import from @testing-library/react',
      '4: import from @testing-library/dom',
    ]);
  });

  it('finds components that are created with `TestBed`', async () => {
    expect(
      await inspectFile(
        browserModeRenderHeuristic,
        `\
import { TestBed } from '@angular/core/testing';
const store = TestBed.inject(Store);
const fixture = TestBed.createComponent(Counter);
`,
      ),
    ).toEqual(['3: TestBed.createComponent']);
  });

  it('finds elements that are queried by hand', async () => {
    expect(
      await inspectFile(
        browserModeRenderHeuristic,
        `\
import { TestBed } from '@angular/core/testing';
const getName = () => fixture.nativeElement.querySelector('h1').textContent;
const getRows = () => element.querySelectorAll<HTMLElement>('tr');
const button = fixture.debugElement.query(By.css('button'));
`,
      ),
    ).toEqual(['2: querySelector', '3: querySelectorAll', '4: query']);
  });

  it('accepts elements that are turned into locators', async () => {
    expect(
      await inspectFile(
        browserModeRenderHeuristic,
        `\
import { page } from 'vitest/browser';
const rows = page.elementLocator(container.querySelector('.rows')!);
const results = repository.query('a');
`,
      ),
    ).toEqual([]);
  });

  it('accepts browser renderers', async () => {
    expect(
      await inspectFile(
        browserModeRenderHeuristic,
        `import { render } from 'vitest-browser-react';`,
      ),
    ).toEqual([]);
  });
});
