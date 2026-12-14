// The code checker (npm run lint). It reads the code without running it and flags mistakes that
// would otherwise only show up as a broken screen: a name used before it's defined, a misspelling,
// one name hiding another, React hooks used in a way that breaks them. It runs on GitHub before
// every publish (.github/workflows/deploy.yml), so a mistake it finds stops the publish.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'dev-dist/', 'node_modules/', 'public/'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, __APP_VERSION__: 'readonly' },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // A name inside a function that hides one outside it (this crashed the blind-date screen once).
      'no-shadow': ['error', { builtinGlobals: false }],
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  // Build and tool settings run in Node, not the browser.
  { files: ['*.config.js', 'scripts/**/*.js'], languageOptions: { globals: globals.node } },
  // Tests.
  { files: ['**/*.test.js'], languageOptions: { globals: { ...globals.node } } },
  // Browser tests: Playwright's fixtures have a `use` that isn't React's.
  { files: ['e2e/**/*.js', 'playwright.config.js'], languageOptions: { globals: globals.node }, rules: { 'react-hooks/rules-of-hooks': 'off' } },
];
