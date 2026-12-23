import globals from 'globals';
const rules = {
  'no-undef': 'error',
  'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none', ignoreRestSiblings: true }],
  'no-dupe-keys': 'error',
  'no-unreachable': 'error',
  'no-const-assign': 'error',
  'no-redeclare': 'error',
  'prefer-const': 'error',
  curly: ['error', 'multi-line'],
  'one-var': ['error', 'never'],
};
export default [
  { ignores: ['docs/', 'dist/', 'node_modules/'] },
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser }, rules },
  { files: ['tests/**/*', 'tools/**/*.cjs', '*.js', '*.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser } }, rules },
];
