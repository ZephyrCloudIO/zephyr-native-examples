# The AI Gift Shop

An Expo app split with Module Federation into a Native Shell, a Host and a remote: a shop selling squishes of seven AI labs' mascots. It shows how Metro, React Native, Expo and Module Federation fit together, and what crosses each boundary. In development every bundle comes from a local Metro; Release builds load the Host and the remote from [Zephyr](#zephyr).

| App                    | Directory              | Role                                                                        | Metro | Native code |
| ---------------------- | ---------------------- | --------------------------------------------------------------------------- | ----: | ----------- |
| `gift_shell`           | `apps/shell`           | The store binary. Links the native modules, loads the Host, no shop UI.     |  8081 | Yes         |
| `gift_host`            | `apps/host`            | The shop: navigation, catalog, cart, product pages, the Under the hood tab. |  8082 | No          |
| `gift_recommendations` | `apps/recommendations` | The "You might also like" carousel on product pages and in the cart.        |  8083 | No          |

Two workspace packages hold what the apps have in common:

- `packages/contracts` (`@ai-gift-shop/contracts`): the types and React contexts that cross the boundaries. Shared as a singleton.
- `packages/ui` (`@ai-gift-shop/ui`): design tokens for light and dark mode, `formatPrice`, and the boundary outline. Not shared: each app bundles its own copy.

## Running it

From the repository root, `pnpm install`. Then, from `metro/ai-gift-shop`:

```bash
pnpm dev       # the three Metro servers, on 8081, 8082 and 8083
pnpm ios       # builds the Shell with `expo run:ios` and installs it on a simulator
pnpm android   # the same on an Android emulator; run `pnpm adbreverse` first
```

The Shell uses Continuous Native Generation: `expo run:*` generates `apps/shell/ios` and `apps/shell/android` from `app.json`, and both are gitignored. Rebuild the Shell after changing its native dependencies; changes to the Host, the remote or the packages only need a reload.

`pnpm publish:ios` and `pnpm ios:release` publish to Zephyr and run a Release Shell instead (see [Zephyr](#zephyr)).

`pnpm typecheck` checks every app and package. `pnpm images` redraws the squishes (see [Images](#images)).

## Boundaries

```mermaid
flowchart TB
  subgraph shell["gift_shell · store binary"]
    natives["expo-haptics · expo-sqlite · zephyr-native-cache<br/>expo-image · react-native-screens · safe-area-context"]
    services["ShellServicesContext<br/>haptics · storage · updates"]
    safearea["SafeAreaProvider"]
  end
  subgraph host["gift_host · the shop"]
    nav["React Navigation"]
    catalog["CatalogContext"]
    cart["CartContext"]
  end
  subgraph recs["gift_recommendations"]
    carousel["Recommendations"]
  end
  shell -- "loads gift_host/App" --> host
  host -- "loads gift_recommendations/Recommendations" --> recs
  services -. context .-> cart
  catalog -. context .-> carousel
  cart -. context .-> carousel
  carousel -- "onSelectProduct(id)" --> nav
  carousel -- "cart.add(id, 'gift_recommendations')" --> cart
```

Each app talks to the next through `@ai-gift-shop/contracts`, and there are two ways across:

- **Context, for app-wide state and services.** The provider sits in the app that owns the state; consumers in any bundle read it with a hook (`useShellServices`, `useCatalog`, `useCart`).
- **Props, for things that depend on where a component is placed.** The Host renders the remote with `productId`, `excludeProductIds`, `title`, `showBoundary` and an `onSelectProduct` callback.

| From → to            | What crosses                                                      | How                                                                                                                   |
| -------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Shell → Host, remote | Haptics, key/value storage, updates, the binary's dependency list | `ShellServicesContext`                                                                                                |
| Shell → Host, remote | Safe-area insets                                                  | `SafeAreaProvider`; the shared `react-native-safe-area-context` makes the Shell's provider the one every bundle reads |
| Host → remote        | Catalog, cart                                                     | `CatalogContext`, `CartContext`                                                                                       |
| Host → remote        | Anchor product, exclusions, title, boundary outline               | Props                                                                                                                 |
| Remote → Host        | "Open this product"                                               | `onSelectProduct` prop: navigation stays in the Host, and the remote never imports a navigator                        |
| Remote → Host        | "Add this to the cart"                                            | `cart.add(id, 'gift_recommendations')`: the Host's toast names the app it came from                                   |

A React context only connects a provider and a consumer created from the same `createContext` call. That's why `@ai-gift-shop/contracts` is shared as a singleton: a copy bundled into the Host would hold different context objects and never see the Shell's provider. Because the Shell provides it, the contracts package ships with the store binary, so keep its runtime part (contexts and hooks) small and stable; its types are erased at build time and can change freely.

Native modules reach the Host and the remote in two ways:

- **Imported directly, shared from the Shell.** `expo-image`, `react-native-screens` and `react-native-safe-area-context`: the Host and the remote import them as usual, and Module Federation hands them the Shell's copy.
- **Behind a Shell service.** `expo-haptics`, `expo-sqlite` and `zephyr-native-cache`: only the Shell imports them. The Host persists its cart with `useShellServices().storage`, buzzes with `.haptics` and checks for updates with `.updates`, so the Shell decides how those work, and the Host runs on any Shell that provides the services.

**Under the hood** (third tab) shows this at runtime: each app's bundle URL, the shared modules and which app provided them, and which native packages are shared or kept behind services. Its **Show app boundaries** switch outlines what each app renders in its color.

Failures stay inside their boundary. If the recommendations remote can't be loaded, the Host shows a placeholder where the carousel would be and the rest of the shop works. If the Host can't be loaded, the Shell shows a retry screen.

## Shared modules and native dependencies

Only the Shell ships in a binary, so only it can link native code. `scripts/federation.cjs` derives every app's Module Federation `shared` config from the apps' `package.json` files:

- The Shell provides, eagerly: `react`, `@ai-gift-shop/contracts`, and each package with native code (an Android project, a podspec or an Expo module config) that the Host or the remote depends on. It also provides `expo-modules-core`, which comes with `expo` and which `expo-image` imports.
- The Host and the remote take what they depend on from the Shell (`import: false`), at the Shell's version.
- A Host or remote that depends on a native package the Shell doesn't provide, or on another version of one, fails when Metro loads its config. A dependency that imports such a package without declaring it fails the build, naming the package and the importing file (`nativeBoundaryResolver`).
- JavaScript-only packages that hold no cross-bundle state stay out of the share scope and are bundled per app: React Navigation in the Host, `@ai-gift-shop/ui` in every app.

`scripts/metro.cjs` builds each app's Metro config from Expo's default config, so each `metro.config.js` only lists the app's own federation settings (name, `exposes`, `remotes`).

These are build-time checks. A Host built against one Shell can still reach an older installed Shell, so ship bundles only to Shells with the same native dependencies.

## Expo and Module Federation

A few things differ from a React Native CLI or Rock setup:

- **Federation runtime in the Shell's entry.** `apps/shell/index.js` imports `mf:init-host` and `mf:async-require` itself. Expo's dev client requests `/.expo/.virtual-metro-entry`, which `@module-federation/metro` doesn't recognize as the host entry, so it wouldn't add them.
- **Serving from the app.** Expo serves an app in a monorepo from the workspace root, while the federation plugin writes a remote's entry relative to the app. The Host and the remote set `server.unstable_serverRoot` to their own directory.
- **Plugin flags.** `unstable_patchInitializeCore` is off: React Native 0.88 runs `react-native/setup-env` and never imports `InitializeCore`, so there's nothing to patch.
- **Share strategy.** The Host and the remote use `loaded-first`. With `version-first`, the Host would fetch every remote's entry while it initializes, and one remote being down would fail the whole Host.
- **Metro version.** Expo SDK 58 runs Metro 0.87.1 and `@module-federation/metro` declares `^0.82.1`. Each app pins Metro 0.87.1, the root `package.json` allows that version through `peerDependencyRules`, and `expo.install.exclude` keeps `expo install --check` from asking for another one.

The root `package.json` patches three packages (`pnpm.patchedDependencies`):

| Patch                                   | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@module-federation__metro@2.9.5.patch` | Two fixes for a remote nested under a Host. A remote's `init` loaded every package in the share scope it was given, including ones it never declared, and failed with `undefined is not a function`; it now loads only its own. And `__METRO_GLOBAL_PREFIX__`, which each bundle sets as a global when it runs, named the most recently loaded remote: the Host then loaded its own split bundles through the remote's loader, from the remote's server. The Babel plugin now inlines each bundle's prefix. |
| `expo@58.1.0.patch`                     | Expo's HMR client registered bundles from every dev server with its own, and the Shell's Metro exited with `UnableToResolveError` when the app loaded a bundle from the Host's server. Proposed upstream in [expo/expo#54315](https://github.com/expo/expo/pull/54315).                                                                                                                                                                                                                                     |
| `expo-modules-jsi@58.0.24.patch`        | Swift 6.2.4 (Xcode 26.3) rejects sending a pointer into an isolated closure in `JavaScriptObject.swift` ([expo/expo#52754](https://github.com/expo/expo/issues/52754)); the package's own `UncheckedSendableBox` carries it.                                                                                                                                                                                                                                                                                |

In development, each remote's entry also bundles React Native's HMR client internals, which `@module-federation/metro` gives every remote so it can hot-reload from its own server. Release bundles built with `bundle-mf-remote` replace them with a shim.

## Images

The squishes are original drawings in each lab's brand colors, without logos, made by `scripts/render-images.mjs`. It renders them to WebP and writes them as data URIs to `apps/host/src/catalog/images.ts`, and renders the Shell's app icon to `apps/shell/assets/icon.png`.

They are inlined rather than `require`d because `@module-federation/metro` resolves an image bundled in a remote against the Shell's dev server, where it doesn't exist. Inline, an image ships and updates with the Host.

## Zephyr

Release builds follow the [React Native Shell + Host architecture](https://docs.zephyr-cloud.io/features/react-native-native-shell): the binary holds only the Shell, which loads the Host from Zephyr, and the Host loads the remote from Zephyr. `pnpm dev` stays on the local Metro servers and needs no Zephyr login.

Each app's `zephyr.config.cjs` names its Zephyr application, in the organization `zephyrcloudio` and the project `zephyr-native-examples`:

| App                    | Zephyr application     | `remoteDependencies`                                          | `runtimeManifest`   |
| ---------------------- | ---------------------- | ------------------------------------------------------------- | ------------------- |
| `gift_shell`           | `gift-shell`           | `gift_host: 'gift-host@demo-${target}'`                       | `'@demo-${target}'` |
| `gift_host`            | `gift-host`            | `gift_recommendations: 'gift-recommendations@demo-${target}'` |                     |
| `gift_recommendations` | `gift-recommendations` |                                                               |                     |

Zephyr replaces `${target}` with `ios` or `android`; the selectors are plain strings, not template literals. `appName` keeps the application names short: Zephyr would otherwise derive them from the scoped package names.

### Environments

Every application has two environments, `demo-ios` and `demo-android`: an environment serves one version, and a version is built for one platform. Each follows the tag of the same name, whose conditions are the platform and the user who set the environments up, so that user's builds move them. Anyone else's builds upload a version without moving an environment.

Environment values reach the apps at runtime, without a new build:

| Application            | Value                             | Effect                                                                            |
| ---------------------- | --------------------------------- | --------------------------------------------------------------------------------- |
| `gift-host`            | `ZE_PUBLIC_SHOP_BANNER`           | A banner under the Shop tab's title; Under the hood shows the value. Unset: none. |
| `gift-recommendations` | `ZE_PUBLIC_RECOMMENDATIONS_LIMIT` | How many squishes the carousel shows. Unset: 4.                                   |

The Host and the remote read them as `process.env.ZE_PUBLIC_*`; Zephyr builds rewrite those reads to look up the environment's value first, with the build's own value as the fallback. A changed value applies the next time the app loads.

The Shell follows its own environment (`runtimeManifest`): each launch applies the `zephyr-manifest.json` that the previous launch fetched from `gift-shell`'s `demo-ios` or `demo-android`, then fetches a fresh one. A remote override for `gift_host` there points every installed Shell at another Host environment, tag or version from the second launch after the change, with no new binary. The first launch of a new binary uses the build-time `gift-host@demo-${target}`.

### Publishing

From `metro/ai-gift-shop`:

```bash
pnpm publish:ios       # the remote, then the Host, to demo-ios
pnpm ios:release       # a Release Shell on a simulator, published to demo-ios as it builds
pnpm publish:android   # the same for demo-android
pnpm android:release   # a Release Shell on an emulator
```

The scripts set `ZE_ENV` to the platform's demo environment; set it yourself to publish elsewhere. Zephyr builds need a Zephyr login (the first one opens a browser) and a git repository with at least one commit, since the branch and commit come from git. A Release Shell needs no Metro and no `adb reverse`.

A Release Shell build fails while `gift-shell` has no version in that platform's environment, because its `runtimeManifest` can't resolve. For the first build on a platform, remove `runtimeManifest` from `apps/shell/zephyr.config.cjs`, build, then put it back and build again. Gradle doesn't track `zephyr.config.cjs`, so on Android delete `apps/shell/android/app/build/generated/assets` before the second build, or it reuses the bundle without `runtimeManifest`.

### How the builds work

- **Commands.** `react-native bundle-mf-remote` publishes the Host and the remote, and `react-native bundle-mf-host` bundles and publishes the Shell. Both come from `zephyr-metro-plugin`, registered in each app's `react-native.config.js`. When Metro runs under one of them, `scripts/metro.cjs` wraps the config with `withZephyr`, which resolves `remoteDependencies` and rewrites the `ZE_PUBLIC_*` reads; `expo start` keeps the localhost remotes.
- **The Shell's bundle phase.** Expo's Release builds bundle with `expo export:embed`, which doesn't run Module Federation. The config plugin `apps/shell/plugins/with-federated-bundle.js` makes Xcode and Gradle run `bundle-mf-host` through React Native's CLI instead.
- **Expo CLI's additions.** React Native's CLI loads the same Metro config without what Expo CLI adds to it, so `scripts/metro.cjs` adds it back for these builds: serving from the app, falling back to `expo`'s own dependencies (`expo-modules-core`, `@babel/runtime`), and Expo's `ReadableStream` polyfill. Without the polyfill, Expo's `fetch` fails on the Shell's first request with `Property 'ReadableStream' doesn't exist`.
- **The native cache.** The Shell registers `zephyr-native-cache` in `index.js` and adds its runtime plugin to its federation config. The plugin caches the Host and remote bundles, checks them for newer versions, and applies environment values and overrides; runtime plugins register globally, so it handles the Host's remote too. Under the hood's **Check for updates** and **Reload app** call it through the Shell's `updates` service, and the Shell's **Retry** screen reloads with it, which also applies a `gift_host` override fetched during the failed launch.
