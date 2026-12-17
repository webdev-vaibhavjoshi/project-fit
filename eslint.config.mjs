/**
 * @file Root ESLint flat config enforcing TypeScript strictness, React Hooks,
 * Prettier compatibility, and architectural boundaries (`eslint-plugin-boundaries` v7).
 */
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import boundaries from 'eslint-plugin-boundaries';
import eslintConfigPrettier from 'eslint-config-prettier';

const toType = (type) => ({ to: { element: { type } } });
const toSameFeature = (type) => ({
  to: { element: { type, captured: { feature: '{{ from.feature }}' } } },
});

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/android/**',
      '**/e2e/**',
      '**/playwright.config.ts',
      'screen-designs/**',
      'apps/mobile/public/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.mjs'],
    languageOptions: {
      globals: globals.node,
    },
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      boundaries,
    },
    settings: {
      'boundaries/elements': [
        { type: 'shared', pattern: 'packages/shared/src/**' },
        { type: 'mobile-app', pattern: 'apps/mobile/src/app/**' },
        { type: 'mobile-ui', pattern: 'apps/mobile/src/components/**' },
        { type: 'mobile-lib', pattern: 'apps/mobile/src/lib/**' },
        { type: 'mobile-db', pattern: 'apps/mobile/src/db/**' },
        { type: 'mobile-sync', pattern: 'apps/mobile/src/sync/**' },
        { type: 'mobile-dev', pattern: 'apps/mobile/src/dev/**' },
        {
          type: 'mobile-feature-index',
          pattern: 'apps/mobile/src/features/*/index.ts',
          partialMatch: false,
          capture: ['feature'],
        },
        {
          type: 'mobile-feature-screens',
          pattern: 'apps/mobile/src/features/*/screens/**',
          capture: ['feature'],
        },
        {
          type: 'mobile-feature-components',
          pattern: 'apps/mobile/src/features/*/components/**',
          capture: ['feature'],
        },
        {
          type: 'mobile-feature-hooks',
          pattern: 'apps/mobile/src/features/*/hooks/**',
          capture: ['feature'],
        },
        {
          type: 'mobile-feature-services',
          pattern: 'apps/mobile/src/features/*/services/**',
          capture: ['feature'],
        },
        {
          type: 'mobile-feature-repositories',
          pattern: 'apps/mobile/src/features/*/repositories/**',
          capture: ['feature'],
        },
        {
          type: 'mobile-feature-schemas',
          pattern: 'apps/mobile/src/features/*/{schemas,types}/**',
          capture: ['feature'],
        },
        { type: 'api-routes', pattern: 'apps/api/src/routes/**' },
        { type: 'api-services', pattern: 'apps/api/src/services/**' },
        { type: 'api-repositories', pattern: 'apps/api/src/repositories/**' },
        { type: 'api-db', pattern: 'apps/api/src/db/**' },
      ],
      'boundaries/include': ['apps/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}'],
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            { from: { element: { type: 'shared' } }, allow: [toType('shared')] },
            {
              from: { element: { type: 'mobile-ui' } },
              allow: [toType('shared'), toType('mobile-ui'), toType('mobile-lib')],
            },
            {
              from: { element: { type: 'mobile-lib' } },
              allow: [toType('shared'), toType('mobile-lib')],
            },
            {
              from: { element: { type: 'mobile-db' } },
              allow: [toType('shared'), toType('mobile-lib'), toType('mobile-db')],
            },
            {
              from: { element: { type: 'mobile-sync' } },
              allow: [
                toType('shared'),
                toType('mobile-lib'),
                toType('mobile-db'),
                toType('mobile-sync'),
              ],
            },
            {
              from: { element: { type: 'mobile-app' } },
              allow: [
                toType('shared'),
                toType('mobile-app'),
                toType('mobile-ui'),
                toType('mobile-lib'),
                toType('mobile-db'),
                toType('mobile-sync'),
                toType('mobile-dev'),
                toType('mobile-feature-index'),
                toType('mobile-feature-screens'),
                toType('mobile-feature-hooks'),
              ],
            },
            {
              from: { element: { type: 'mobile-dev' } },
              allow: [
                toType('shared'),
                toType('mobile-ui'),
                toType('mobile-lib'),
                toType('mobile-db'),
                toType('mobile-dev'),
                toType('mobile-feature-index'),
              ],
            },
            {
              from: { element: { type: 'mobile-feature-index' } },
              allow: [
                toType('shared'),
                toSameFeature('mobile-feature-screens'),
                toSameFeature('mobile-feature-components'),
                toSameFeature('mobile-feature-hooks'),
                toSameFeature('mobile-feature-services'),
                toSameFeature('mobile-feature-schemas'),
              ],
            },
            {
              from: [
                { element: { type: 'mobile-feature-screens' } },
                { element: { type: 'mobile-feature-components' } },
              ],
              allow: [
                toType('shared'),
                toType('mobile-ui'),
                toType('mobile-lib'),
                toType('mobile-feature-index'),
                toSameFeature('mobile-feature-components'),
                toSameFeature('mobile-feature-hooks'),
                toSameFeature('mobile-feature-schemas'),
              ],
            },
            {
              from: { element: { type: 'mobile-feature-hooks' } },
              allow: [
                toType('shared'),
                toType('mobile-lib'),
                toType('mobile-sync'),
                toType('mobile-feature-index'),
                toSameFeature('mobile-feature-hooks'),
                toSameFeature('mobile-feature-services'),
                toSameFeature('mobile-feature-schemas'),
              ],
            },
            {
              from: { element: { type: 'mobile-feature-services' } },
              allow: [
                toType('shared'),
                toType('mobile-lib'),
                toType('mobile-sync'),
                toSameFeature('mobile-feature-services'),
                toSameFeature('mobile-feature-repositories'),
                toSameFeature('mobile-feature-schemas'),
              ],
            },
            {
              from: { element: { type: 'mobile-feature-repositories' } },
              allow: [
                toType('shared'),
                toType('mobile-lib'),
                toType('mobile-db'),
                toSameFeature('mobile-feature-repositories'),
                toSameFeature('mobile-feature-schemas'),
              ],
            },
            {
              from: { element: { type: 'mobile-feature-schemas' } },
              allow: [toType('shared'), toSameFeature('mobile-feature-schemas')],
            },
            {
              from: { element: { type: 'api-routes' } },
              allow: [toType('shared'), toType('api-routes'), toType('api-services')],
            },
            {
              from: { element: { type: 'api-services' } },
              allow: [toType('shared'), toType('api-services'), toType('api-repositories')],
            },
            {
              from: { element: { type: 'api-repositories' } },
              allow: [toType('shared'), toType('api-repositories'), toType('api-db')],
            },
            {
              from: { element: { type: 'api-db' } },
              allow: [toType('shared'), toType('api-db')],
            },
          ],
        },
      ],
    },
  },
  eslintConfigPrettier,
);
