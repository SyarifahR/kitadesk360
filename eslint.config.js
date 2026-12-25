const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'mcp-server/dist/*'],
  },
  {
    settings: {
      'import/resolver': {
        typescript: { project: './tsconfig.json' },
        node: true,
      },
    },
  },
  {
    files: ['mcp-server/**/*.{ts,js}'],
    rules: { 'import/no-unresolved': 'off' },
  },
  {
    files: ['scripts/**/*.js', 'jest.setup.js', 'eslint.config.js'],
    languageOptions: {
      globals: { require: 'readonly', module: 'writable', process: 'readonly', __dirname: 'readonly', jest: 'readonly' },
    },
  },
]);
