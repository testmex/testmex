import { describe, expect, it } from 'vitest';
import { fileTags } from '../../core/identifiers';
import { inspectFile } from '../testing';
import { browserModeActionsHeuristic } from './browser-mode-actions.heuristic';

describe('browserModeActionsHeuristic', () => {
  it('finds synthetic events', async () => {
    expect(
      await inspectFile(
        browserModeActionsHeuristic,
        `\
import { createEvent, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
fireEvent.click(screen.getByText('Cook'));
fireEvent(node, createEvent.drop(node));
input.dispatchEvent(new Event('input'));
debugElement.triggerEventHandler('click');
`,
      ),
    ).toEqual([
      '2: import from @testing-library/user-event',
      '3: fireEvent.click',
      '4: fireEvent',
      '5: dispatchEvent',
      '6: triggerEventHandler',
    ]);
  });

  it('finds clicks that are not awaited', async () => {
    expect(
      await inspectFile(
        browserModeActionsHeuristic,
        `\
import { page } from 'vitest/browser';
container.querySelector('button').click();
page.getByText('Cook').click();
`,
      ),
    ).toEqual([
      '2: click() that is not awaited',
      '3: click() that is not awaited',
    ]);
  });

  it('accepts actions of the browser', async () => {
    expect(
      await inspectFile(
        browserModeActionsHeuristic,
        `\
import { page, userEvent } from 'vitest/browser';
await page.getByText('Cook').click();
await userEvent.keyboard('{Escape}');
`,
      ),
    ).toEqual([]);
  });

  it('finds synthetic events in test helpers', async () => {
    expect(
      await inspectFile(
        browserModeActionsHeuristic,
        `\
import { fireEvent } from '@testing-library/react';
export const click = (el: Element) => fireEvent.click(el);
`,
        { fileName: 'src/testing/driver.ts', tags: [fileTags.code] },
      ),
    ).toEqual(['2: fireEvent.click']);
  });

  it('ignores production code', async () => {
    expect(
      await inspectFile(
        browserModeActionsHeuristic,
        `link.click(); window.dispatchEvent(new Event('resize'));`,
        { fileName: 'src/download.ts', tags: [fileTags.code] },
      ),
    ).toEqual([]);
  });
});
