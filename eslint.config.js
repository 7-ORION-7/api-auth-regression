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
    // A case must behave the same against both targets and must not leave the lab. So it only
    // gets the `vampi` and `security` fixtures, and it cannot be skipped or expected to fail.
    files: ['tests/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\.\\./src/(case|jwt|vampi)\\.ts$)', message: 'Cases only import from src/.' }] },
      ],
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Send every request through vampi.' }],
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
        {
          selector: 'CallExpression[callee.name="test"] > :function > ObjectPattern > Property:not([key.name=/^(vampi|security)$/])',
          message: 'Cases only use the vampi and security fixtures.',
        },
        {
          selector: 'CallExpression[callee.name="test"] > :function[params.length>1]',
          message: 'Cases must not read the test info: it shows the target.',
        },
        {
          selector: 'MemberExpression[object.name="test"]',
          message: 'Cases only call test(...matrixCase(id), ...).',
        },
        {
          selector: 'ExpressionStatement > CallExpression[callee.name="security"]',
          message: 'security() checks nothing without a matcher, such as .toBe().',
        },
      ],
    },
  },
);
