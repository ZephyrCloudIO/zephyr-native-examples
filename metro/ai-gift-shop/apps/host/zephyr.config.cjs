const {environment} = require('../../scripts/environment.cjs');

/**
 * The Host's Zephyr settings, read by `bundle-mf-remote` (`pnpm publish:ios`).
 *
 * - `org`, `project`: explicit, so builds don't depend on the git origin naming the GitHub
 *   repository. Branch and commit still come from git.
 * - `appName`: it uploads as `gift-host.zephyr-native-examples.zephyrcloudio`.
 * - `remoteDependencies`: the recommendations remote the Host is built against, from the
 *   `production-${target}` environment, or `demo-${target}` in the demo's builds
 *   (scripts/environment.cjs).
 */
module.exports = {
  org: 'zephyrcloudio',
  project: 'zephyr-native-examples',
  appName: 'gift-host',
  remoteDependencies: {
    gift_recommendations: `gift-recommendations@${environment()}`,
  },
};
