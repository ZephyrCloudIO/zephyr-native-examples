const {zephyrMetroReactNativeCli} = require('zephyr-metro-plugin');

/** `react-native bundle-mf-remote` (`pnpm publish:ios`): bundles the Host and uploads it to Zephyr. */
module.exports = {
  commands: zephyrMetroReactNativeCli({projectRoot: __dirname}).commands,
};
