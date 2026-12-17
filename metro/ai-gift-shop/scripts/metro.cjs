'use strict';
/**
 * Metro configs for the three apps: Expo's default config wrapped by Module Federation, with the
 * share policy from federation.cjs. Each app's metro.config.js passes only its own federation
 * settings (name, exposes, remotes).
 *
 * React Native CLI's `bundle-mf-host` (the Shell's Release build, run by Xcode and Gradle) and
 * `bundle-mf-remote` (`pnpm publish:ios`) are Zephyr builds: withZephyr resolves the remotes from
 * each app's zephyr.config.cjs and rewrites `ZE_PUBLIC_*` reads, and the commands from
 * react-native.config.js upload the result. `expo start` stays local, with the localhost remotes.
 */
const path = require('node:path');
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

/** Resolves a package as the app in `appDir` does; scripts/ has no node_modules. */
function resolveFromApp(appDir, id) {
  return require.resolve(id, {paths: [appDir]});
}

function fromApp(appDir, id) {
  return require(resolveFromApp(appDir, id));
}

/**
 * The platform of a Zephyr build, or undefined outside one. withZephyr needs the platform as
 * `target` and can't tell a bundle command from `expo start`, so the config reads both from the
 * command line. Temporary: ZephyrCloudIO/zephyr-packages#825 makes withZephyr take them from the
 * running bundle command, after which this function and the `target` option can go.
 */
function zephyrTarget() {
  const command = process.argv[2];
  if (command !== 'bundle-mf-host' && command !== 'bundle-mf-remote')
    return undefined;
  const platform = process.argv[process.argv.indexOf('--platform') + 1];
  if (platform !== 'ios' && platform !== 'android')
    throw new Error(
      `${command}: expected --platform ios or android, got ${platform}`,
    );
  return platform;
}

function federate(appDir, config, federation) {
  const {withModuleFederation} = fromApp(appDir, '@module-federation/metro');
  const target = zephyrTarget();
  if (target === undefined)
    return withModuleFederation(config, federation, options);

  // React Native's CLI runs these builds, not Expo's, so what Expo CLI adds to its Metro config is
  // added here. Temporary: module-federation/core#5366 makes the bundle commands add the first
  // three themselves.
  // - It serves from the app, so asset paths are relative to it.
  // - It falls back to `expo`'s own dependencies: the shared expo-modules-core, and the Babel
  //   helpers babel-preset-expo compiles to.
  // - It polyfills ReadableStream, which `expo/fetch` (Expo's global fetch) reads responses with.
  // - Its transform cache varies by each `EXPO_PUBLIC_*` value babel-preset-expo inlines. Under
  //   React Native's CLI it doesn't: a module transformed with one value was reused with another
  //   (the update demo's v3 publish shipped v2). Keying the whole cache on the values keeps them
  //   apart. This stays until the bundle commands vary the transform cache by these values
  //   themselves; check module-federation/core#5366 before removing it.
  // - Its Metro knows every option in the config. Expo builds its default config with Metro
  //   0.88.1 (@expo/metro-config), React Native's CLI loads it with Metro 0.87.1, and that Metro
  //   prints a "Validation Warning: Unknown option" for each of these four, twice per build. They
  //   are new in 0.88 and hold their defaults, so dropping them changes nothing. This stays until
  //   React Native's CLI and Expo run the same Metro.
  for (const option of [
    'unstable_middleware',
    'unstable_onServerCreated',
    'unstable_priorityMiddleware',
  ])
    delete config.server[option];
  delete config.unstable_hedgeCacheReadsAfterMs;
  config.cacheVersion = [
    config.cacheVersion,
    ...Object.keys(process.env)
      .filter(name => name.startsWith('EXPO_PUBLIC_'))
      .sort()
      .map(name => `${name}=${process.env[name]}`),
  ].join('\0');
  config.server.unstable_serverRoot = appDir;
  const expoDir = path.dirname(resolveFromApp(appDir, 'expo/package.json'));
  config.resolver.extraNodeModules = {
    ...config.resolver.extraNodeModules,
    ...Object.fromEntries(
      ['expo-modules-core', '@babel/runtime'].map(name => [
        name,
        path.dirname(
          require.resolve(`${name}/package.json`, {paths: [expoDir]}),
        ),
      ]),
    ),
  };
  const getPolyfills = config.serializer.getPolyfills;
  config.serializer.getPolyfills = context => [
    ...getPolyfills(context),
    path.join(expoDir, 'virtual/streams.js'),
  ];
  const {withZephyr} = fromApp(appDir, 'zephyr-metro-plugin');
  return withZephyr({
    name: federation.name,
    target,
    remotes: federation.remotes,
  })(config).then(zephyrConfig =>
    withModuleFederation(zephyrConfig, federation, options),
  );
}

/** The Shell: the federation host. It provides every shared module, eagerly. */
function shellConfig(appDir, federation) {
  const {getDefaultConfig} = fromApp(appDir, 'expo/metro-config');
  return federate(appDir, getDefaultConfig(appDir), {
    ...federation,
    shared: shellShared(),
    shareStrategy: 'loaded-first',
    // Caches the bundles the Shell loads and applies the Shell environment's overrides. Runtime
    // plugins register globally, so it handles the Host's remote too.
    runtimePlugins: [
      resolveFromApp(appDir, 'zephyr-native-cache/runtime-plugin'),
    ],
  });
}

/** The Host or a remote: takes every shared module from the Shell. */
function remoteConfig(appDir, federation) {
  const {getDefaultConfig} = fromApp(appDir, 'expo/metro-config');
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
  return federate(appDir, config, {
    ...federation,
    shared,
    // Not 'version-first': it fetches every remote's entry while this container initializes, to
    // compare versions, so one remote that is down would fail the whole Host. Every shared
    // module comes from the Shell anyway; 'loaded-first' loads a remote when it's first used.
    shareStrategy: 'loaded-first',
  });
}

module.exports = {shellConfig, remoteConfig};
