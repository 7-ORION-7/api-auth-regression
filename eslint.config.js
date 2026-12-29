import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['reports/']),
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-floating-promises': [
        'error',
        { allowForKnownSafeCalls: [{ from: 'package', name: 'test', package: 'node:test' }] },
      ],
    },
  },
  {
    // A case must behave the same against both targets: it cannot know which one it is
    // running against, and it cannot be skipped or marked as an expected failure.
    files: ['tests/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [{ name: '@playwright/test', message: 'Import test, expect and matrixCase from src/case.ts.' }] },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name=/^(skip|fixme|fail|only)$/]',
          message: 'Cases are never skipped, focused or marked as expected failures.',
        },
        {
          selector: 'MemberExpression[property.name=/^(env|project)$/]',
          message: 'Cases must not know which target they run against.',
        },
      ],
    },
  },
);
