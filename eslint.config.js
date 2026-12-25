import eslint from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      '.pnpm-store/**',
      'pnpm-lock.yaml',
      'work/**',
      'apps/invitation/prototypes/**',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['apps/invitation/**/*.cjs'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: {
      ...tseslint.configs.disableTypeChecked.rules,
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: ['apps/invitation/qa/**/*.cjs'],
    languageOptions: { globals: { ...globals.browser, Story: 'readonly', Game: 'readonly' } },
  },
  {
    files: ['apps/invitation/src/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...Object.fromEntries(
          [
            'module',
            'Openings',
            'Passage',
            'Dialogue',
            'Bookmarks',
            'Reading',
            'Prologue',
            'Game',
            'Bonds',
            'Econ',
            'Balance',
            'Story',
            'Wallet',
            'Save',
            'NPCArt',
            'SeatedArt',
            'Cards',
            'seatedPortraits',
          ].map((name) => [name, 'readonly']),
        ),
      },
    },
  },
);
