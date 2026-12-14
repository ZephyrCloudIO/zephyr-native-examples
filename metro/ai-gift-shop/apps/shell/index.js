// The federation host init and bundle loader. The plugin's generated host entry imports them
// too, but Expo's dev client asks for `/.expo/.virtual-metro-entry`, which the plugin's
// host-entry rewrite doesn't match, so they're imported here to be in the graph either way.
import 'mf:init-host';
import 'mf:async-require';

import {withAsyncStartup} from '@module-federation/metro/bootstrap';
import {registerRootComponent} from 'expo';
import ZephyrNativeCache from 'zephyr-native-cache';

// Caches the bundles the Shell loads and checks them for updates: every 5 minutes, or every 10
// seconds in the demos' build (scripts/lib/demo.ts), so an update shows up while you watch. It
// registers before anything loads the Host.
ZephyrNativeCache.register({
  pollIntervalMs: process.env.EXPO_PUBLIC_DEMO_VERSION ? 10_000 : undefined,
});

// Renders the Shell once the federation runtime has initialized its share scope.
registerRootComponent(withAsyncStartup(() => require('./src/Shell'))());
