/**
 * Bugs to inject in the code under test: `[file, code, broken code]`.
 *
 * Jest tests catch all of them (see `score.mjs --validate`), so a migrated test
 * suite that does not is weaker than the original, even if it is green.
 */
const ui = 'libs/frontend/shared/ui/src';
const operations = 'libs/frontend/operations/feature/src';
const signatures = 'libs/frontend/signatures/feature/src';
const contracts = 'libs/backend/contracts/feature/src';
const files = 'libs/backend/files/infra/src';
const legals = 'libs/crossplatform/legals/core/src';
const util = 'libs/crossplatform/shared/util/src';

export const MUTANTS = [
  [`${ui}/popin.tsx`, `event.key === 'Escape'`, `event.key !== ''`],
  [`${ui}/popin.tsx`, `onClick={(event) => event.stopPropagation()}`, ``],
  [`${ui}/popin.tsx`, `closeRef.current?.focus();`, ``],
  [
    `${ui}/popin.tsx`,
    `return () => document.removeEventListener('keydown', onKeyDown);`,
    ``,
  ],
  [`${ui}/tabs.tsx`, `tabs.filter((tab) => !tab.isDisabled)`, `tabs`],
  [`${ui}/tabs.tsx`, `document.getElementById(\`tab-\${id}\`)?.focus();`, ``],
  [`${ui}/tabs.tsx`, `disabled={isDisabled}`, ``],
  [`${ui}/accordion.tsx`, `hidden={!isOpen}`, ``],
  [`${ui}/accordion.tsx`, `'accordion accordion--open'`, `'accordion'`],
  [`${ui}/money-field.tsx`, `value < 0`, `false`],
  [`${ui}/money-field.tsx`, `aria-invalid={error !== null}`, ``],
  [`${ui}/money-field.tsx`, `onChange(null);`, ``],
  [`${ui}/select-field.tsx`, `Choisir…`, `Choisir`],
  [`${ui}/toaster.tsx`, `toast.id !== id`, `false`],
  [`${ui}/toaster.tsx`, `TOAST_DURATION);`, `TOAST_DURATION - 10);`],
  [`${ui}/tooltip.tsx`, `onMouseLeave={() => setIsVisible(false)}`, ``],
  [`${ui}/tooltip.tsx`, `aria-describedby={isVisible ? id : undefined}`, ``],
  [`${ui}/file-drop.tsx`, `onDragLeave={() => setIsDragging(false)}`, ``],
  [`${ui}/file-drop.tsx`, `file.name.endsWith(accept)`, `true`],
  [`${ui}/pagination.tsx`, `disabled={current === total}`, ``],
  [`${operations}/operation-list.tsx`, `search.toLowerCase()`, `search`],
  [`${operations}/operation-list.tsx`, `status === 'open'`, `true`],
  [`${operations}/operation-list.tsx`, `disabled={status === 'closed'}`, ``],
  [`${operations}/operation-list.tsx`, `await archiveOperation(id);`, ``],
  [`${operations}/operation-wizard.tsx`, `price === null ?`, `false ?`],
  [`${operations}/operation-wizard.tsx`, `disabled={isSaving}`, ``],
  [`${operations}/operation-wizard.tsx`, `disabled={type === ''}`, ``],
  [
    `${operations}/operation-details.tsx`,
    `onClose={close}`,
    `onClose={() => {}}`,
  ],
  [`${operations}/use-selection.ts`, `next.size < max`, `true`],
  [
    `${operations}/use-selection.ts`,
    `ids.filter((id) => selected.has(id))`,
    `[...selected].sort()`,
  ],
  [`${signatures}/signature-status.tsx`, `status !== 'pending'`, `false`],
  [
    `${signatures}/signature-status.tsx`,
    `return () => clearInterval(timer);`,
    ``,
  ],
  [
    `${signatures}/use-draft.ts`,
    `localStorage.removeItem(\`draft:\${key}\`);`,
    ``,
  ],
  [`${signatures}/use-draft.ts`, `console.warn('draft not saved', error);`, ``],
  [
    `${signatures}/share-link.tsx`,
    `await navigator.clipboard`,
    `navigator.clipboard`,
  ],
  [`${signatures}/reading-tracker.tsx`, `entry.isIntersecting`, `true`],
  [
    `${signatures}/reading-tracker.tsx`,
    `observer.observe(endRef.current!);`,
    ``,
  ],
  [`${signatures}/signers-form.tsx`, `disabled={state === 'sending'}`, ``],
  [
    `${signatures}/signers-form.tsx`,
    `(_, i) => i !== index`,
    `(_, i) => i === index`,
  ],
  [
    `${signatures}/responsive-toolbar.tsx`,
    `return () => list.removeEventListener('change', onChange);`,
    `return () => {};`,
  ],
  [
    'apps/api/src/operations.service.ts',
    `await this._assertAccess(userId, organizationId);`,
    ``,
  ],
  [
    'apps/api/src/operations.controller.ts',
    `title: body.title.trim()`,
    `title: body.title`,
  ],
  [`${contracts}/contract-exporter.ts`, `await renderer.close();`, ``],
  [`${contracts}/contract-exporter.ts`, `contract.status === 'signed'`, `true`],
  [
    `${contracts}/contracts.service.ts`,
    `await this._repository.save(updated);`,
    ``,
  ],
  [
    `${contracts}/contracts.service.ts`,
    `emails.filter(isValidEmail)`,
    `emails`,
  ],
  [`${contracts}/reminders.ts`, `clearInterval(this._timer);`, ``],
  [`${contracts}/signature-provider.ts`, `{ cause: error }`, `{}`],
  [`${files}/config.ts`, `?? 'files-dev'`, `?? 'files'`],
  [`${files}/antivirus-client.ts`, `!response.ok`, `false`],
  [`${files}/upload-queue.ts`, `this.emit('failed', error as Error);`, ``],
  [`${files}/file-namer.ts`, `checksum(content)`, `content`],
  [`${legals}/fees.ts`, `isNew ? 0.007`, `isNew ? 0.008`],
  [`${legals}/clause-numbering.ts`, `if (clause.isHidden)`, `if (false)`],
  [
    `${legals}/template.ts`,
    `this.name = 'MissingVariableError';`,
    `this.variable = '';`,
  ],
  [`${util}/csv.ts`, `index + 2`, `index + 1`],
  [`${util}/debounce.ts`, `    clearTimeout(timer);\n`, ``],
  [`${util}/retry.ts`, `delay * 2 ** (attempt - 1)`, `delay`],
];
