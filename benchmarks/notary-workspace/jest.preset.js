const { join } = require('node:path');

module.exports = {
  testMatch: ['**/?(*.)+(spec|test).?([mc])[jt]s?(x)'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'mts', 'mjs', 'cts', 'cjs', 'json'],
  moduleNameMapper: {
    '^@notary/shared-util$': join(__dirname, 'libs/crossplatform/shared/util/src/index.ts'),
    '^@notary/legals-core$': join(__dirname, 'libs/crossplatform/legals/core/src/index.ts'),
    '^@notary/contracts-feature$': join(__dirname, 'libs/backend/contracts/feature/src/index.ts'),
    '^@notary/shared-ui$': join(__dirname, 'libs/frontend/shared/ui/src/index.ts'),
  },
  transform: {
    '^.+\\.[cm]?[jt]sx?$': [
      '@swc/jest',
      {
        jsc: {
          target: 'es2022',
          parser: { syntax: 'typescript', tsx: true, decorators: true },
          transform: {
            legacyDecorator: true,
            decoratorMetadata: true,
            react: { runtime: 'automatic' },
          },
        },
      },
    ],
  },
};
