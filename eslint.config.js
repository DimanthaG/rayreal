import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// ESLint 10 understands JSX references itself, so no React plugin is needed for unused/undefined checks.
export default [
  { ignores: ['dist/', '.claude/'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      // The two classic hook rules only; the plugin's React Compiler rules are left off.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // `catch (_)` marks a deliberately ignored error.
      'no-unused-vars': ['error', { caughtErrorsIgnorePattern: '^_' }],
      // Existing code rethrows friendlier messages without `cause`.
      'preserve-caught-error': 'warn',
    },
  },
  {
    // Plain <script> files served as-is.
    files: ['public/**/*.js'],
    languageOptions: { sourceType: 'script' },
  },
  {
    // Build config, tests and Vercel middleware run in Node.
    files: ['*.config.js', 'middleware.js', 'tests/**'],
    languageOptions: { globals: globals.node },
  },
];
