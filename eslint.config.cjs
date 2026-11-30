const expo = require('eslint-config-expo/flat');

module.exports = [
  { ignores: ['android/**', 'ios/**', 'dist/**', '.expo/**', '.sjyc-build/**'] },
  ...expo,
  {
    files: ['scripts/**/*.mjs', 'scripts/**/*.cjs'],
    languageOptions: { globals: { Buffer: 'readonly' } },
    // Node reads these variables at runtime. Metro only inlines variables in the apps.
    rules: { 'expo/no-env-var-destructuring': 'off' },
  },
];
