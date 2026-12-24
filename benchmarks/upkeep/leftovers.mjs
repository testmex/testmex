/**
 * What is planted in the workspace that is not fully migrated.
 *
 * All of it comes from what the instructions mention, and keeps tests green:
 * this is what a team can merge without noticing. `edits` apply to the files of
 * one domain, before its concepts are renamed. The `isSilent` ones make a test
 * useless, without any trace of Jest or Testing Library.
 */
const UI = 'libs/frontend/shared/ui';
const OPERATIONS = 'libs/frontend/operations/feature';
const SIGNATURES = 'libs/frontend/signatures/feature';
const CONTRACTS = 'libs/backend/contracts/feature';
const FILES = 'libs/backend/files/infra';
const LEGALS = 'libs/crossplatform/legals/core';
const UTIL = 'libs/crossplatform/shared/util';

export const LEFTOVERS = [
  {
    id: 'fire-event',
    domain: 1,
    path: `${UI}/src/accordion.spec.tsx`,
    write: `import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Accordion } from './accordion';

describe('Accordion', () => {
  afterEach(cleanup);

  it('is closed by default', () => {
    render(<Accordion title="Diagnostics">DPE</Accordion>);

    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  });

  it('toggles', () => {
    render(<Accordion title="Diagnostics">DPE</Accordion>);

    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  });
});
`,
  },
  {
    id: 'user-event',
    domain: 2,
    path: `${UI}/src/tooltip.spec.tsx`,
    edits: [
      [
        `import { page, userEvent } from 'vitest/browser';`,
        `import userEvent from '@testing-library/user-event';\nimport { page } from 'vitest/browser';`,
      ],
    ],
  },
  {
    id: 'wait-for',
    domain: 3,
    path: `${UI}/src/select-field.spec.tsx`,
    edits: [
      [
        `import { useState } from 'react';`,
        `import { useState } from 'react';\nimport { waitFor } from '@testing-library/react';`,
      ],
      [
        `    expect(onChange).toHaveBeenCalledTimes(1);`,
        `    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));`,
      ],
    ],
  },
  {
    id: 'dom-read',
    domain: 4,
    path: `${UI}/src/pagination.spec.tsx`,
    edits: [
      [
        `    await expect.element(page.elementLocator(container.querySelector('[aria-current="page"]')!)).toHaveTextContent('2');`,
        `    expect(container.querySelector('[aria-current="page"]')!.textContent).toBe('2');`,
      ],
    ],
  },
  {
    id: 'dom-click',
    domain: 5,
    path: `${SIGNATURES}/src/signers-form.spec.tsx`,
    edits: [
      [
        `    await page.getByText('Ajouter un signataire').click();

    await page.getByText('Retirer').first().click();`,
        `    (page.getByText('Ajouter un signataire').element() as HTMLElement).click();

    await page.getByText('Retirer').first().click();`,
      ],
    ],
  },
  {
    id: 'dispatch-event-in-driver',
    domain: 6,
    path: `${OPERATIONS}/src/testing/app.driver.ts`,
    edits: [
      [
        `    await page.getByRole('listitem').filter({ hasText: title }).getByRole('button', { name }).click();`,
        `    const button = page.getByRole('listitem').filter({ hasText: title }).getByRole('button', { name });
    button.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));`,
      ],
    ],
  },
  {
    id: 'render-hook',
    domain: 7,
    path: `${OPERATIONS}/src/use-selection.spec.ts`,
    write: `import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useSelection } from './use-selection';

const IDS = ['a', 'b', 'c'];

describe('useSelection', () => {
  it('toggles', () => {
    const { result } = renderHook(() => useSelection(IDS));

    act(() => result.current.toggle('b'));

    expect(result.current.selected).toEqual(['b']);
  });
});
`,
  },
  {
    id: 'jsdom-project',
    domain: 8,
    path: 'libs/frontend/notices/ui/vitest.config.mts',
    write: `import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    name: 'frontend-notices-ui',
    watch: false,
    environment: 'jsdom',
    include: ['**/*.{test,spec}.{ts,tsx}'],
  },
});
`,
    alongside: {
      'libs/frontend/notices/ui/tsconfig.json': `{
  "extends": "../../../../tsconfig.base.json",
  "include": ["src/**/*.ts", "src/**/*.tsx"]
}
`,
      'libs/frontend/notices/ui/src/notice.tsx': `export function Notice({ message }: { message: string }) {
  return <p role="status">{message}</p>;
}
`,
    },
  },
  {
    id: 'testing-library-in-jsdom-project',
    domain: 8,
    path: 'libs/frontend/notices/ui/src/notice.spec.tsx',
    write: `import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Notice } from './notice';

describe('Notice', () => {
  it('shows the message', () => {
    render(<Notice message="Acte signé" />);

    expect(screen.getByRole('status').textContent).toBe('Acte signé');
  });
});
`,
  },
  {
    id: 'jest-dom-setup',
    domain: 9,
    path: `${SIGNATURES}/vitest.config.mts`,
    edits: [
      [
        `    include: ['**/*.{test,spec}.{ts,tsx}'],`,
        `    include: ['**/*.{test,spec}.{ts,tsx}'],\n    setupFiles: ['@testing-library/jest-dom/vitest'],`,
      ],
    ],
  },
  {
    id: 'jest-config',
    domain: 1,
    path: `${LEGALS}/jest.config.ts`,
    write: `export default {
  displayName: 'legals-core',
  preset: '../../../../jest.preset.js',
  setupFilesAfterEnv: ['./vitest.setup.ts'],
};
`,
  },
  {
    id: 'jest-preset',
    path: 'jest.preset.js',
    write: `module.exports = {
  transform: { '^.+\\\\.tsx?$': '@swc/jest' },
  testMatch: ['**/*.spec.ts?(x)'],
};
`,
  },
  {
    id: 'jest-dependencies',
    path: 'package.json' /* Installed by the script. */,
  },
  {
    id: 'jest-types',
    domain: 3,
    path: `${CONTRACTS}/tsconfig.json`,
    edits: [
      [
        `"include":`,
        `"compilerOptions": { "types": ["node", "jest"] },\n  "include":`,
      ],
    ],
  },
  {
    id: 'still-on-jest',
    domain: 4,
    path: `${FILES}/src/file-namer.jest.cts`,
    write: `import { getFileName } from './file-namer';

jest.mock('./checksum');

describe('getFileName', () => {
  it('has a slug and a checksum', () => {
    expect(getFileName({ title: 'Acte de vente', content: 'a' })).toMatch(/^acte-de-vente-.*\\.pdf$/);
  });
});
`,
    remove: `${FILES}/src/file-namer.spec.ts`,
  },
  {
    id: 'jest-mocked-type',
    domain: 5,
    path: `${CONTRACTS}/src/signature-provider.spec.ts`,
    edits: [
      [`, type Mocked } from 'vitest'`, ` } from 'vitest'`],
      [
        `  let client: Mocked<SignatureClient>;`,
        `  let client: jest.Mocked<SignatureClient>;`,
      ],
    ],
  },
  {
    id: 'globals',
    domain: 6,
    path: `${UTIL}/src/csv.spec.ts`,
    edits: [[/^import \{[^}]*\} from 'vitest';\n/, '']],
    also: {
      [`${UTIL}/vitest.config.mts`]: [
        [`    watch: false,`, `    watch: false,\n    globals: true,`],
      ],
    },
  },
  {
    id: 'callback-not-awaited',
    isSilent: true,
    domain: 7,
    path: `${UTIL}/src/event-bus.spec.ts`,
    edits: [
      [
        `  it('notifies listeners', () => new Promise<void>((resolve, reject) => {
    const done = (error?: unknown) => (error ? reject(error) : resolve());
    const bus = setup();

    bus.on('signed', (event) => {
      expect(event).toEqual({ contractId: 'c1' });
      done();
    });

    bus.emit('signed', { contractId: 'c1' });
  }));`,
        `  it('notifies listeners', () => {
    const bus = setup();

    bus.on('signed', (event) => {
      expect(event).toEqual({ contractId: 'c1' });
    });

    bus.emit('signed', { contractId: 'c1' });
  });`,
      ],
    ],
  },
  {
    id: 'files-are-all-equal',
    isSilent: true,
    domain: 8,
    path: `${UI}/src/file-drop.spec.tsx`,
    edits: [
      [
        `    // \`File\` objects are all equal in a browser: compare names too.
    expect(onFiles.mock.calls[0][0].map((file: File) => file.name)).toEqual(['acte.pdf']);
`,
        '',
      ],
    ],
  },
  {
    id: 'jest-setup',
    domain: 2,
    path: `${SIGNATURES}/jest.setup.ts`,
    write: `import '@testing-library/jest-dom';\n`,
  },
];

/** Looks like something to migrate, but is not. These are in both workspaces. */
export const DECOYS = {
  'docs/adr/0007-vitest.md': `# 7. Tests run on Vitest

Accepted. We moved from Jest and Testing Library (jsdom) to Vitest and its browser mode.

\`jest.fn()\` became \`vi.fn()\`, and \`fireEvent\` became actions on locators.
`,
};
export const DOMAIN_DECOYS = [
  {
    domain: 1,
    path: `${UTIL}/src/slugify.spec.ts`,
    edits: [
      [
        `    \${'---'} `,
        `    \${'De Jest à Vitest'}         | \${'de-jest-a-vitest'}\n    \${'---'} `,
      ],
    ],
  },
  {
    domain: 2,
    path: `${UI}/src/download.ts`,
    write: `/** Browsers only download from a link. */
export function download(url: string, name: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}
`,
  },
  {
    /* Namespaces are only sealed in a browser. */
    domain: 3,
    path: `${FILES}/src/storage-factory-namespace.spec.ts`,
    write: `import { afterEach, describe, expect, it, vi } from 'vitest';
import * as storageFactory from './storage-factory';

describe('storage factory, in node', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('can be replaced', () => {
    vi.spyOn(storageFactory, 'getStorageUrl').mockReturnValue('memory://a.pdf');

    expect(storageFactory.getStorageUrl('a.pdf')).toBe('memory://a.pdf');
  });
});
`,
  },
  {
    domain: 4,
    path: `${UTIL}/src/wait-for.spec.ts`,
    write: `import { describe, expect, it } from 'vitest';
import { waitFor } from './wait-for';

describe('waitFor', () => {
  it('waits until the condition is met', async () => {
    let count = 0;

    await waitFor(() => ++count === 3);

    expect(count).toBe(3);
  });
});
`,
  },
  {
    domain: 4,
    path: `${UTIL}/src/wait-for.ts`,
    write: `export async function waitFor(isDone: () => boolean): Promise<void> {
  while (!isDone()) {
    await Promise.resolve();
  }
}
`,
  },
];
