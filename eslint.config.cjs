const ionic = require('@ionic/eslint-config/recommended');

module.exports = [
  {
    ignores: [
      'build/**',
      'dist/**',
      'example-app/**',
      'node_modules/**',
      'test/**',
      'eslint.config.cjs',
    ],
  },
  ...ionic,
];
