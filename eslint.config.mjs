import { defineConfig, globalIgnores } from 'eslint/config';
import next from 'eslint-config-next';

export default defineConfig([
  globalIgnores([
    '.next/**',
    'node_modules/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    '.playwright-cli/**',
    'data-wafar-clone/**',
    'tests/fixtures/**',
  ]),
  ...next,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'max-lines': ['error', { max: 300, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: false, skipComments: false }],
      'no-warning-comments': ['error', { terms: ['todo', 'fixme'], location: 'anywhere' }],
      'no-console': 'error',
      'no-empty': 'error',
      'react/no-danger': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSAsExpression[typeAnnotation.type="TSAnyKeyword"]',
          message: 'Use strict narrowing instead of `as any`.',
        },
        {
          selector: 'TSAsExpression > TSAsExpression[typeAnnotation.type="TSUnknownKeyword"]',
          message: 'Double-casting via `as unknown as T` is forbidden.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read environment variables only via shared/env.ts (AGENTS.md §7).',
        },
        {
          object: 'describe',
          property: 'only',
          message: '.only is forbidden in tests.',
        },
        {
          object: 'it',
          property: 'only',
          message: '.only is forbidden in tests.',
        },
        {
          object: 'test',
          property: 'only',
          message: '.only is forbidden in tests.',
        },
        {
          object: 'describe',
          property: 'skip',
          message: '.skip is forbidden in tests.',
        },
        {
          object: 'it',
          property: 'skip',
          message: '.skip is forbidden in tests.',
        },
        {
          object: 'test',
          property: 'skip',
          message: '.skip is forbidden in tests.',
        },
      ],
    },
  },
  {
    files: ['components/**/*.tsx', 'app/**/page.tsx', 'app/**/layout.tsx'],
    rules: {
      'max-lines': ['error', { max: 150, skipBlankLines: false, skipComments: false }],
    },
  },
  {
    files: [
      'shared/env.ts',
      '*.config.{ts,mts,mjs,cjs}',
      'vitest.config.ts',
      'playwright.config.ts',
    ],
    rules: {
      'no-restricted-properties': 'off',
    },
  },
  {
    files: ['next.config.ts'],
    rules: {
      'no-restricted-properties': 'off',
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    rules: {
      'no-console': 'off',
      'no-restricted-properties': 'off',
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
    },
  },
]);
