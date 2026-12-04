const {zephyrMetroReactNativeCli} = require('zephyr-metro-plugin');

/**
 * `react-native bundle-mf-host`: the Release build's bundle phase (plugins/with-federated-bundle.js)
 * bundles the Shell with Module Federation and uploads it to Zephyr.
 */
module.exports = {
  commands: zephyrMetroReactNativeCli({projectRoot: __dirname}).commands,
};
