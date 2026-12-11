import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'dev-dist/**/*',
      'build/**/*',
      'node_modules/**/*',
      'api/index.js',
      'data/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
