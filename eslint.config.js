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
      'apps/qinghe/src/.qa/**',
      'apps/qinghe/src/art/chrome-profile/**',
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
    files: ['apps/{invitation,idle,qinghe,ember}/**/*.cjs'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: {
      ...tseslint.configs.disableTypeChecked.rules,
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: ['apps/{idle,qinghe,ember,2048,arcade}/**/*.js', 'apps/{idle,qinghe}/**/*.cjs'],

    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        Phaser: 'readonly',
        QH_ART: 'readonly',
        QHOpening: 'readonly',
        createTowerSimulation: 'readonly',
        createTowerControls: 'readonly',
        drawTowerPlayer: 'readonly',
        drawTower: 'readonly',
      },
    },
  },
  {
    files: ['apps/qinghe/src/qa.cjs'],
    rules: { 'no-redeclare': ['error', { builtinGlobals: false }] },
  },
  {
    files: ['apps/ember/web/*.js', 'apps/qinghe/src/art/paint.js'],
    // The standalone builders concatenate these functions into a single script.
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          varsIgnorePattern:
            '^(createTowerSimulation|createTowerControls|drawTower|drawTowerPlayer|render)$',
        },
      ],
    },
  },
  {
    files: ['apps/idle/src/game-view.js'],
    rules: { 'no-empty': ['error', { allowEmptyCatch: true }] },
  },
  {
    files: ['apps/qinghe/src/app.js'],
    rules: { 'no-irregular-whitespace': ['error', { skipTemplates: true }] },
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
