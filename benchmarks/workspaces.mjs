import { join } from 'node:path';
import { ANGULAR_MUTANTS } from './mutants-angular.mjs';
import { MUTANTS } from './mutants.mjs';

export const WORKSPACES = {
  react: {
    path: join(import.meta.dirname, 'notary-workspace'),
    mutants: MUTANTS,
    componentsGoal: `Tests of React components and hooks (all the projects in libs/frontend) must run in Vitest browser mode (Chromium with Playwright, headless), using vitest-browser-react, locators, browser actions, and assertions that retry. Nothing should be left from Testing Library nor from jsdom.`,
  },
  angular: {
    path: join(import.meta.dirname, 'notary-angular-workspace'),
    mutants: ANGULAR_MUTANTS,
    componentsGoal: `All the tests must run in Vitest browser mode (Chromium with Playwright, headless). Tests of Angular components and directives must use vitest-browser-angular, locators, browser actions, and assertions that retry. Nothing should be left from Testing Library nor from jsdom. Compile Angular with @analogjs/vite-plugin-angular.`,
    /* What tests run with on Jest, and must keep running with. */
    zones: {
      'libs/frontend/shared/ng-ui': false,
      'libs/frontend/documents/feature': true,
      'libs/frontend/appointments/feature': false,
    },
  },
};
