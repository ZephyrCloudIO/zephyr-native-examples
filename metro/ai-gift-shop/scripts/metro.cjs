'use strict';
/**
 * Metro configs for the three apps: Expo's default config wrapped by Module Federation, with the
 * share policy from federation.cjs. Each app's metro.config.js passes only its own federation
 * settings (name, exposes, remotes).
 */
const {
  consumerShared,
  nativeBoundaryResolver,
  shellShared,
} = require('./federation.cjs');

/** Passed to withModuleFederation by every app. */
const options = {
  flags: {
    // Expo resolves React Native's HMRClient to its own client; this gives each remote one
    // that talks to its own dev server.
    unstable_patchHMRClient: true,
    // React Native 0.88 runs `react-native/setup-env` before the entry and never imports
    // InitializeCore, so there is nothing for this patch to change. With it off, the plugin
    // runs the federation host init ahead of Expo's pre-main modules instead.
    unstable_patchInitializeCore: false,
    unstable_patchRuntimeRequire: true,
  },
};

/** Requires a package as the app in `appDir` resolves it; scripts/ has no node_modules. */
function fromApp(appDir, id) {
  return require(require.resolve(id, {paths: [appDir]}));
}

/** The Shell: the federation host. It provides every shared module, eagerly. */
function shellConfig(appDir, federation) {
  const {getDefaultConfig} = fromApp(appDir, 'expo/metro-config');
  const {withModuleFederation} = fromApp(appDir, '@module-federation/metro');
  return withModuleFederation(
    getDefaultConfig(appDir),
    {...federation, shared: shellShared(), shareStrategy: 'loaded-first'},
    options,
  );
}

/** The Host or a remote: takes every shared module from the Shell. */
function remoteConfig(appDir, federation) {
  const {getDefaultConfig} = fromApp(appDir, 'expo/metro-config');
  const {withModuleFederation} = fromApp(appDir, '@module-federation/metro');
  const config = getDefaultConfig(appDir);
  // Expo serves an app in a monorepo from the workspace root, but the federation plugin writes
  // the remote's entry relative to the app. Serving from the app keeps the two aligned; Expo's
  // watchFolders still reach the workspace's node_modules and packages.
  config.server.unstable_serverRoot = appDir;
  const shared = consumerShared(appDir);
  config.resolver.resolveRequest = nativeBoundaryResolver(
    appDir,
    shared,
    config.resolver.resolveRequest,
  );
  return withModuleFederation(
    config,
    // Not 'version-first': it fetches every remote's entry while this container initializes, to
    // compare versions, so one remote that is down would fail the whole Host. Every shared
    // module comes from the Shell anyway; 'loaded-first' loads a remote when it's first used.
    {...federation, shared, shareStrategy: 'loaded-first'},
    options,
  );
}

module.exports = {shellConfig, remoteConfig};
