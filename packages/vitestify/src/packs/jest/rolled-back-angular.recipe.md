# rolled-back, with Angular

- `Expected to be running in 'ProxyZone'`: import `@analogjs/vitest-angular/setup-zone` in a setup file, set `globals: true`, and do not import `it` nor `beforeEach` from `vitest` in tests that use `fakeAsync`.
- `NG0100`, or a view that does not refresh, in a project that uses zone.js: tests became zoneless. Do not change them, change the setup file: `setupTestBed({ zoneless: false, providers: [provideZoneChangeDetection()] })`.
- Snapshot with `_ngcontent-…` or `ng-…` attributes, or comments: set `globals: true`, and import `@analogjs/vitest-angular/setup-serializers` in a setup file.
