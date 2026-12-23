# Notary Angular workspace

Angular workspace on Jest used to benchmark migrations to Vitest. See [the benchmark](../README.md).

- `libs/frontend/shared/ng-ui`: zoneless, signals.
- `libs/frontend/documents/feature`: zone.js, `Eager` and `OnPush` components, `fakeAsync`.
- `libs/frontend/appointments/feature`: zoneless, router, module mocks, snapshots.

All the code is made up.
