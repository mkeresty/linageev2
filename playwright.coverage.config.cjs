module.exports = {
  ...require('./playwright.config.cjs'),
  testMatch: ['**/*.spec.cjs', '**/*.wallet.cjs'],
};
