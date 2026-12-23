import { describe, expect, it } from 'vitest';
import { inspectFile } from '../testing';
import { browserModeAssertionsHeuristic } from './browser-mode-assertions.heuristic';

describe('browserModeAssertionsHeuristic', () => {
  it('finds assertions that read the DOM once', async () => {
    expect(
      await inspectFile(
        browserModeAssertionsHeuristic,
        `\
import { screen } from '@testing-library/react';
expect(screen.getByText('Cook')).toBeInTheDocument();
expect(button).not.toBeDisabled();
expect(screen.queryByText('Cook')).toBeNull();
expect(container.querySelector('p')?.textContent).toBe('Cook');
`,
      ),
    ).toEqual([
      '2: expect(…).toBeInTheDocument',
      '3: expect(…).toBeDisabled',
      '4: expect(…).toBeNull',
      '5: expect(…).toBe',
    ]);
  });

  it('finds explicit retries', async () => {
    expect(
      await inspectFile(
        browserModeAssertionsHeuristic,
        `\
import { screen, waitFor } from '@testing-library/react';
await waitFor(() => expect(cook).toHaveBeenCalled());
await screen.findByText('Ready');
await waitForElementToBeRemoved(loader);
`,
      ),
    ).toEqual(['2: waitFor', '3: findByText', '4: waitForElementToBeRemoved']);
  });

  it('accepts assertions that retry and those that are not about the DOM', async () => {
    expect(
      await inspectFile(
        browserModeAssertionsHeuristic,
        `\
import { page } from 'vitest/browser';
await expect.element(page.getByText('Cook')).toBeInTheDocument();
await expect.poll(() => titles()).toEqual(['a']);
expect(cook).toHaveBeenCalledWith('pasta');
expect(container.innerHTML).toMatchSnapshot();
`,
      ),
    ).toEqual([]);
  });
});
