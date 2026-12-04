/**
 * The recommendations remote's Zephyr settings, read by `bundle-mf-remote` (`pnpm publish:ios`).
 * It uploads as `gift-recommendations.zephyr-native-examples.zephyrcloudio`. `org` and `project`
 * are explicit, so builds don't depend on the git origin naming the GitHub repository.
 */
module.exports = {
  org: 'zephyrcloudio',
  project: 'zephyr-native-examples',
  appName: 'gift-recommendations',
};
