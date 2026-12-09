const {environment} = require('../../scripts/environment.cjs');

/**
 * The Shell's Zephyr settings, read by its Release build (`bundle-mf-host`).
 *
 * - `org`, `project`: explicit, so builds don't depend on the git origin naming the GitHub
 *   repository. Branch and commit still come from git.
 * - `appName`: it uploads as `gift-shell.zephyr-native-examples.zephyrcloudio`. Zephyr would
 *   otherwise name it after the scoped package, `-ai-gift-shop-shell`.
 * - `remoteDependencies`: the Host the binary falls back to, from the `production-${target}`
 *   environment, or `demo-${target}` in the demo's builds (scripts/environment.cjs).
 * - `runtimeManifest`: installed Shells follow the Shell's own environment, picked the same way.
 *   Each launch applies the `zephyr-manifest.json` the previous launch fetched from it, so a
 *   `gift_host` remote override or a `ZE_PUBLIC_*` value set on that environment reaches the
 *   Shell without a new binary. The build fails while that environment has no Shell version
 *   yet: build once per platform with this field removed, then put it back. Temporary:
 *   ZephyrCloudIO/zephyr-packages#827 with ZephyrCloudIO/zephyr-cloud-io#4816 bind an existing
 *   environment before its first version, so an existing application needs no such build; a
 *   brand-new application still needs one build without this field, which creates it.
 */
module.exports = {
  org: 'zephyrcloudio',
  project: 'zephyr-native-examples',
  appName: 'gift-shell',
  remoteDependencies: {
    gift_host: `gift-host@${environment()}`,
  },
  runtimeManifest: `@${environment()}`,
};
