import { findingType } from '../../core/models/finding';

export const findingTypes = {
  browserModeActions: findingType('browser-mode-actions'),
  browserModeAssertions: findingType('browser-mode-assertions'),
  browserModeConfig: findingType('browser-mode-config'),
  browserModeMocks: findingType('browser-mode-mocks'),
  browserModeRender: findingType('browser-mode-render'),
} as const;
