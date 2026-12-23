import {
  defineAgentTransform,
  type Recipe,
} from '../../core/models/agent-transform';
import { definePack } from '../../core/models/pack';
import { browserModeActionsHeuristic } from './heuristics/browser-mode-actions.heuristic';
import { browserModeAssertionsHeuristic } from './heuristics/browser-mode-assertions.heuristic';
import { browserModeConfigHeuristic } from './heuristics/browser-mode-config.heuristic';
import { browserModeMocksHeuristic } from './heuristics/browser-mode-mocks.heuristic';
import { browserModeRenderHeuristic } from './heuristics/browser-mode-render.heuristic';
import { findingTypes } from './identifiers';
import actionsRecipe from './recipes/browser-mode-actions.md?raw';
import assertionsRecipe from './recipes/browser-mode-assertions.md?raw';
import configRecipe from './recipes/browser-mode-config.md?raw';
import mocksRecipe from './recipes/browser-mode-mocks.md?raw';
import renderAngularRecipe from './recipes/browser-mode-render-angular.md?raw';
import renderReactRecipe from './recipes/browser-mode-render-react.md?raw';
import renderRecipe from './recipes/browser-mode-render.md?raw';
import fakeTimersRecipe from './recipes/fake-timers.md?raw';

const FAKE_TIMERS: Recipe = {
  fileName: 'fake-timers.md',
  content: fakeTimersRecipe,
};

export default definePack({
  name: 'browser-mode',
  agentTransforms: [
    defineAgentTransform({
      name: 'browser-mode-config',
      group: 'browser-mode',
      findingType: findingTypes.browserModeConfig,
      heuristic: browserModeConfigHeuristic,
      recipe: { fileName: 'browser-mode-config.md', content: configRecipe },
    }),
    defineAgentTransform({
      name: 'browser-mode-render',
      group: 'browser-mode',
      findingType: findingTypes.browserModeRender,
      heuristic: browserModeRenderHeuristic,
      recipe: {
        fileName: 'browser-mode-render.md',
        content: renderRecipe,
        details: [
          {
            fileName: 'browser-mode-render-react.md',
            content: renderReactRecipe,
          },
          {
            fileName: 'browser-mode-render-angular.md',
            content: renderAngularRecipe,
          },
          FAKE_TIMERS,
        ],
      },
    }),
    defineAgentTransform({
      name: 'browser-mode-actions',
      group: 'browser-mode',
      findingType: findingTypes.browserModeActions,
      heuristic: browserModeActionsHeuristic,
      recipe: {
        fileName: 'browser-mode-actions.md',
        content: actionsRecipe,
        details: [FAKE_TIMERS],
      },
    }),
    defineAgentTransform({
      name: 'browser-mode-assertions',
      group: 'browser-mode',
      findingType: findingTypes.browserModeAssertions,
      heuristic: browserModeAssertionsHeuristic,
      recipe: {
        fileName: 'browser-mode-assertions.md',
        content: assertionsRecipe,
        details: [FAKE_TIMERS],
      },
    }),
    defineAgentTransform({
      name: 'browser-mode-mocks',
      group: 'browser-mode',
      findingType: findingTypes.browserModeMocks,
      heuristic: browserModeMocksHeuristic,
      recipe: { fileName: 'browser-mode-mocks.md', content: mocksRecipe },
    }),
  ],
});
