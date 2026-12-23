/**
 * Bugs to inject in the Angular workspace: `[file, code, broken code]`.
 * See `mutants.mjs`.
 */
const ui = 'libs/frontend/shared/ng-ui/src';
const documents = 'libs/frontend/documents/feature/src';
const appointments = 'libs/frontend/appointments/feature/src';

const EAGER = 'changeDetection: ChangeDetectionStrategy.Eager';
const ON_PUSH = 'changeDetection: ChangeDetectionStrategy.OnPush';

/* What should not happen happens: a test that asserts before the view is refreshed misses it. */
const UNEXPECTED_CHANGES = [
  [
    `${documents}/reading-tracker.ts`,
    `entries.some((entry) => entry.isIntersecting)`,
    `true`,
  ],
  [`${documents}/document-card.ts`, ON_PUSH, EAGER],
  [
    `${appointments}/attendance.ts`,
    `event.appointmentId !== this.appointmentId()`,
    `false`,
  ],
  [`${appointments}/slot-picker.ts`, `if (!isStale)`, `if (true)`],
  [`${documents}/document-search.ts`, `search.length < MIN_LENGTH`, `false`],
  [
    `${documents}/document-list.ts`,
    `this.sendError = '';`,
    `this.documents = this.documents?.map((document) => ({ ...document, status: 'sent' }));`,
  ],
  [`${ui}/toaster.ts`, `if (toast.level === 'info')`, `if (true)`],
  [`${ui}/toaster.ts`, `(toast) => toast.id !== id`, `(toast) => toast.id < 0`],
  [
    `${ui}/autocomplete.ts`,
    `this.text.set(text);`,
    `this.text.set(text); this.isOpen.set(true);`,
  ],
  [
    `${ui}/autocomplete.ts`,
    `this.isOpen() && this.activeIndex() >= 0`,
    `this.isOpen()`,
  ],
];

/* The view is not refreshed: a test that refreshes it by force misses it. */
const MISSING_REFRESHES = [
  [
    `${documents}/reading-tracker.ts`,
    `this.changeDetectorRef.markForCheck();`,
    ``,
  ],
  [
    `${documents}/upload-panel.ts`,
    `        this.changeDetectorRef.markForCheck();`,
    ``,
  ],
  [
    `${documents}/upload-panel.ts`,
    `    this.progress = null;\n    this.changeDetectorRef.markForCheck();`,
    `    this.progress = null;`,
  ],
  [`${documents}/document-list.ts`, EAGER, ON_PUSH],
  [
    `${appointments}/attendance.ts`,
    `this.changeDetectorRef.markForCheck();`,
    ``,
  ],
  [
    `${ui}/toaster.ts`,
    `this.toasts = [...this.toasts, toast];\n        this.changeDetectorRef.markForCheck();`,
    `this.toasts = [...this.toasts, toast];`,
  ],
];

const OTHERS = [
  [
    `${documents}/upload-panel.ts`,
    `file.size > MAX_SIZE`,
    `file.size >= MAX_SIZE`,
  ],
  [`${documents}/upload-panel.ts`, `this.progress = percent;`, ``],
  [
    `${documents}/document-list.ts`,
    `document.id === id ?`,
    `document.id !== id ?`,
  ],
  [`${documents}/document-list.ts`, `error: () => (this.hasFailed = true)`, ``],
  [
    `${documents}/document-search.ts`,
    `debounceTime(SEARCH_DEBOUNCE)`,
    `debounceTime(SEARCH_DEBOUNCE - 1)`,
  ],
  [`${documents}/document-search.ts`, `    distinctUntilChanged(),\n`, ``],
  [`${documents}/document-search.ts`, `.pipe(catchError(() => of([])))`, ``],
  [`${documents}/document-form.ts`, `[disabled]="isSaving"`, ``],
  [
    `${documents}/document-form.ts`,
    `Validators.max(500)`,
    `Validators.max(501)`,
  ],
  [`${documents}/document-form.ts`, `this.form.markAllAsTouched();`, ``],
  [`${documents}/document-form.ts`, `        this.form.reset();`, ``],
  [`${documents}/documents.service.ts`, `RETRY_DELAY * attempt`, `RETRY_DELAY`],
  [`${documents}/documents.service.ts`, `error.status >= 500`, `true`],
  [`${documents}/documents.service.ts`, `encodeURIComponent(id)`, `id`],
  [
    `${documents}/autosave.service.ts`,
    `auditTime(AUTOSAVE_INTERVAL)`,
    `auditTime(AUTOSAVE_INTERVAL - 1)`,
  ],
  [`${documents}/autosave.service.ts`, `this.destroyed$.next();`, ``],
  [
    `${documents}/sign.guard.ts`,
    `document?.status === 'sent'`,
    `document?.status !== 'draft'`,
  ],
  [
    `${documents}/inactivity-banner.ts`,
    `this.isVisible = false;\n    /*`,
    `/*`,
  ],
  [
    `${documents}/document-card.ts`,
    `[disabled]="document.status !== 'draft'"`,
    ``,
  ],
  [
    `${appointments}/countdown.ts`,
    `clearInterval(interval);\n        this.ended`,
    `this.ended`,
  ],
  [
    `${appointments}/countdown.ts`,
    `this.seconds() <= 60`,
    `this.seconds() < 60`,
  ],
  [`${appointments}/appointment-calendar.ts`, `+ 6) % 7`, `) % 7`],
  [`${appointments}/appointment-calendar.ts`, ` && status !== 'cancelled'`, ``],
  [`${appointments}/slot-picker.ts`, `this.bookingId.set(slot.id);`, ``],
  [
    `${appointments}/slot-picker.ts`,
    `slots.filter(({ id }) => id !== slot.id)`,
    `slots`,
  ],
  [
    `${appointments}/appointments.store.ts`,
    `localStorage.setItem(STORAGE_KEY, this.filter())`,
    `this.filter()`,
  ],
  [
    `${appointments}/attendance.ts`,
    `this.names.filter((name) => name !== event.name)`,
    `[...this.names]`,
  ],
  [
    `${appointments}/appointment-page.ts`,
    `@if (appointment.status !== 'cancelled') {`,
    `@if (true) {`,
  ],
  [
    `${appointments}/appointment-page.ts`,
    `appointment()?.status === 'cancelled'`,
    `appointment()?.status !== 'pending'`,
  ],
  [
    `${ui}/confirm-button.ts`,
    `this.timer = setTimeout(() => this.isArmed.set(false), CONFIRM_DURATION);`,
    ``,
  ],
  [`${ui}/confirm-button.ts`, `[disabled]="disabled()"`, ``],
  [`${ui}/tooltip.directive.ts`, `'(mouseleave)': 'hide()',`, ``],
  [
    `${ui}/tooltip.directive.ts`,
    `ngOnDestroy() {\n    this.hide();`,
    `ngOnDestroy() {`,
  ],
  [`${ui}/tooltip.directive.ts`, ` || this.ntTooltip() === ''`, ``],
  [`${ui}/pagination.ts`, `page !== this.page()`, `true`],
  [`${ui}/pagination.ts`, `[disabled]="page() >= pageCount()"`, ``],
  [
    `${ui}/click-outside.directive.ts`,
    ` && !this.host.contains(event.target)`,
    ``,
  ],
  [
    `${ui}/autocomplete.ts`,
    `    clearTimeout(this.timer);\n    this.timer`,
    `    this.timer`,
  ],
  [`${ui}/accordion.ts`, `[attr.aria-expanded]="isOpen()"`, ``],
];

export const ANGULAR_MUTANTS = [
  ...UNEXPECTED_CHANGES,
  ...MISSING_REFRESHES,
  ...OTHERS,
];
