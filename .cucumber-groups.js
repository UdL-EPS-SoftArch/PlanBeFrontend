module.exports = {
  default: {
    paths: ['tests/e2e/groups.feature'],
    format: ['progress'],
    require: ['tests/e2e/support/**/*.ts', 'tests/e2e/steps/**/*.steps.ts'],
    requireModule: ['ts-node/register'],
  },
};
