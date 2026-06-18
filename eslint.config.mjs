import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierConfig from 'eslint-config-prettier';

const commonGlobals = {
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  URL: 'readonly',
};

const nodeGlobals = {
  Buffer: 'readonly',
  __dirname: 'readonly',
  exports: 'readonly',
  module: 'readonly',
  process: 'readonly',
  require: 'readonly',
};

const browserGlobals = {
  Blob: 'readonly',
  document: 'readonly',
  fetch: 'readonly',
  FileReader: 'readonly',
  HTMLImageElement: 'readonly',
  localStorage: 'readonly',
  navigator: 'readonly',
  window: 'readonly',
};

export default [
  {
    ignores: [
      '**/.venv/**',
      '**/coverage/**',
      '**/dist/**',
      '**/node_modules/**',
      '**/vite.config.*.timestamp*',
      '**/vitest.config.*.timestamp*',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: commonGlobals,
    },
  },
  {
    files: [
      '*.config.{js,mjs,cjs}',
      'apps/backend/**/*.{ts,js,mjs,cjs}',
      'apps/frontend/*.{js,mjs,cjs}',
    ],
    languageOptions: {
      globals: {
        ...commonGlobals,
        ...nodeGlobals,
      },
    },
  },
  {
    files: ['**/*.config.{js,mjs,cjs}'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: ['apps/frontend/src/**/*.{ts,tsx}'],
    languageOptions: {
      globals: {
        ...commonGlobals,
        ...browserGlobals,
      },
    },
  },
  prettierConfig,
];
