// Read by `app-core-cli check` only (it looks for .violations/config.ts in the module folder, and honours only $severity).
// The three layers of an app (dsl-renderer): reported as warnings, not blocking, until the module is brought in line (todo 226).
// Remove the three lines when the findings reach zero.
export default {
  rules: {
    '@wadeck-app/dsl-renderer/violations/no-styling-in-business': { $severity: 'warning' },
    '@wadeck-app/dsl-renderer/violations/fork-contract': { $severity: 'warning' },
    '@wadeck-app/dsl-renderer/violations/no-duplicate-of-dsl-ui': { $severity: 'warning' },
  },
};
