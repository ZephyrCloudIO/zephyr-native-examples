// The federation host init and bundle loader. The plugin's generated host entry imports them
// too, but Expo's dev client asks for `/.expo/.virtual-metro-entry`, which the plugin's
// host-entry rewrite doesn't match, so they're imported here to be in the graph either way.
import 'mf:init-host';
import 'mf:async-require';

import {withAsyncStartup} from '@module-federation/metro/bootstrap';
import {registerRootComponent} from 'expo';

// Renders the Shell once the federation runtime has initialized its share scope.
registerRootComponent(withAsyncStartup(() => require('./src/Shell'))());
