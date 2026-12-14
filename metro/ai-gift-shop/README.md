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

Failures stay inside their boundary. If the recommendations remote can't be loaded, the Host shows a placeholder where the carousel would be and the rest of the shop works. If the Shop tab's catalog throws while rendering, the tab shows an error card under its hero and the other tabs work. If the Host can't be loaded, the Shell shows a retry screen.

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
- **Metro version.** React Native 0.88 runs Metro 0.87.1, Expo SDK 58's CLI and Metro config have moved to 0.88.1, and `@module-federation/metro` declares `^0.82.1`. Each app pins Metro 0.87.1, the one React Native's CLI builds with, the root `package.json` allows that version through `peerDependencyRules`, and `expo.install.exclude` keeps `expo install --check` from asking for another one.

The root `package.json` patches four packages (`pnpm.patchedDependencies`):

| Patch                                   | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@module-federation__metro@2.9.5.patch` | Two fixes for a remote nested under a Host. A remote's `init` loaded every package in the share scope it was given, including ones it never declared, and failed with `undefined is not a function`; it now loads only its own. And `__METRO_GLOBAL_PREFIX__`, which each bundle sets as a global when it runs, named the most recently loaded remote: the Host then loaded its own split bundles through the remote's loader, from the remote's server. The Babel plugin now inlines each bundle's prefix. |
| `expo@58.1.0.patch`                     | Expo's HMR client registered bundles from every dev server with its own, and the Shell's Metro exited with `UnableToResolveError` when the app loaded a bundle from the Host's server. Proposed upstream in [expo/expo#54315](https://github.com/expo/expo/pull/54315).                                                                                                                                                                                                                                     |
| `expo-modules-jsi@58.0.24.patch`        | Swift 6.2.4 (Xcode 26.3) rejects sending a pointer into an isolated closure in `JavaScriptObject.swift` ([expo/expo#52754](https://github.com/expo/expo/issues/52754)); the package's own `UncheckedSendableBox` carries it.                                                                                                                                                                                                                                                                                |
| `zephyr-metro-plugin@1.11.0.patch`      | For [`metro/native-shell`](../native-shell/README.md), which shows each app's Zephyr build number: the publish commands write it to `node_modules/.zephyr-metro/build-info.json` in the app. The gift shop doesn't read the file.                                                                                                                                                                                                                                                                           |

In development, each remote's entry also bundles React Native's HMR client internals, which `@module-federation/metro` gives every remote so it can hot-reload from its own server. Release bundles built with `bundle-mf-remote` replace them with a shim.

## Images

The squishes are original drawings in each lab's brand colors, without logos, made by `scripts/render-images.mjs`. It renders them to WebP and writes them as data URIs to `apps/host/src/catalog/images.ts`, and renders the Shell's app icon to `apps/shell/assets/icon.png`.

They are inlined rather than `require`d because `@module-federation/metro` resolves an image bundled in a remote against the Shell's dev server, where it doesn't exist. Inline, an image ships and updates with the Host.

## Zephyr

Release builds follow the [React Native Shell + Host architecture](https://docs.zephyr-cloud.io/features/react-native-native-shell): the binary holds only the Shell, which loads the Host from Zephyr, and the Host loads the remote from Zephyr. `pnpm dev` stays on the local Metro servers and needs no Zephyr login.

Each app's `zephyr.config.cjs` names its Zephyr application, in the organization `zephyrcloudio` and the project `zephyr-native-examples`:

| App                    | Zephyr application     | `remoteDependencies`                                                | `runtimeManifest`         |
| ---------------------- | ---------------------- | ------------------------------------------------------------------- | ------------------------- |
| `gift_shell`           | `gift-shell`           | `gift_host: 'gift-host@production-${target}'`                       | `'@production-${target}'` |
| `gift_host`            | `gift-host`            | `gift_recommendations: 'gift-recommendations@production-${target}'` |                           |
| `gift_recommendations` | `gift-recommendations` |                                                                     |                           |

Zephyr replaces `${target}` with `ios` or `android`. Builds with `EXPO_PUBLIC_DEMO_VERSION` set (the [update demo](#update-demo)'s and the [auto demo](#auto-demo)'s) resolve `demo-${target}` instead; `scripts/environment.cjs` picks the suffix. `appName` keeps the application names short: Zephyr would otherwise derive them from the scoped package names.

### Environments

Every application has four environments: an environment serves one version, and a version is built for one platform. Each follows the tag of the same name:

| Environment and tag                    | Tag conditions                                                   | Moved by                                                                                              |
| -------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `production-ios`, `production-android` | CI, branch `main`, the platform. For `gift-shell`: the platform. | The [publish workflow](../../.github/workflows/ai-gift-shop-publish.yml) on `main`; every Shell build |
| `demo-ios`, `demo-android`             | The platform                                                     | Every build, by anyone                                                                                |

The `gift-shell` production tags match only the platform for now, so every Shell build, demo or TestFlight, moves them and the environment always has a version for a Release build's `runtimeManifest` to resolve. Other builds of the Host and the remote upload a version without moving a production environment.

Environment values reach the apps at runtime, without a new build:

| Application            | Value                             | Effect                                                                            |
| ---------------------- | --------------------------------- | --------------------------------------------------------------------------------- |
| `gift-host`            | `ZE_PUBLIC_SHOP_BANNER`           | A banner under the Shop tab's title; Under the hood shows the value. Unset: none. |
| `gift-recommendations` | `ZE_PUBLIC_RECOMMENDATIONS_LIMIT` | How many squishes the carousel shows. Unset: 4.                                   |

The Host and the remote read them as `process.env.ZE_PUBLIC_*`; Zephyr builds rewrite those reads to look up the environment's value first, with the build's own value as the fallback. A changed value applies the next time the app loads.

The Shell follows its own environment (`runtimeManifest`): each launch applies the `zephyr-manifest.json` that the previous launch fetched from `gift-shell`'s environment for the platform, then fetches a fresh one. A remote override for `gift_host` there points every installed Shell at another Host environment, tag or version from the second launch after the change, with no new binary. The first launch of a new binary uses the build-time `gift-host@production-${target}`.

Zephyr keeps an environment's dependency entries: a new Shell version deployed there only adds the applications the environment doesn't have yet. So the first Shell version deployed to an environment sets its `gift_host` entry, and later versions, whatever Host they were built against, leave it alone; only a remote override changes it. See [Publishing](#publishing) for the build that would point production at the demo Host.

### Publishing

On `main`, `.github/workflows/ai-gift-shop-publish.yml` publishes the remote, then the Host, for both platforms, which moves the production environments. It needs the repository secret `ZE_CI_TOKEN`; without it the workflow's first step fails. Changes to Markdown files alone don't trigger it. By hand, from `metro/ai-gift-shop`:

```bash
pnpm publish:ios       # the remote, then the Host
pnpm ios:release       # a Release Shell on a simulator, published to Zephyr as it builds
pnpm publish:android   # the same for Android
pnpm android:release   # a Release Shell on an emulator
```

These build against the production environments and move the demo ones. Add `EXPO_PUBLIC_DEMO_VERSION=v1` to build against the demo environments instead. Zephyr builds need a Zephyr login (the first one opens a browser; `ZE_SECRET_TOKEN` skips it) and a git repository with at least one commit, since the branch and commit come from git. A Release Shell needs no Metro and no `adb reverse`.

Don't build a Release Shell with `EXPO_PUBLIC_DEMO_VERSION` to work around a production environment that has no Host yet. `gift-shell`'s production tags match only the platform, so that build is deployed to `gift-shell`'s `production-<platform>` too, and if it's the first Shell version there it sets that environment's `gift_host` to `gift-host@demo-<platform>` for good. Run the publish workflow first instead, and check that `gift-shell`'s `production-ios` and `production-android` dependencies name `gift-host@production-<platform>`.

A Release Shell build fails while `gift-shell` has no version in the environment its `runtimeManifest` names. For the first build on a platform, remove `runtimeManifest` from `apps/shell/zephyr.config.cjs`, build, then put it back and build again. Gradle doesn't track `zephyr.config.cjs` or the environment, so on Android delete `apps/shell/android/app/build/generated/assets` before the second build, or it reuses the earlier bundle. This is temporary: see [How the builds work](#how-the-builds-work).

### TestFlight

`apps/shell/eas.json` has a `testing` profile that builds the Shell for the App Store with EAS, keeping the build number on EAS and incrementing it on each build, and a `testing` submit profile for TestFlight. `app.json` declares no non-exempt encryption, so TestFlight skips the export-compliance question.

`production-ios` must serve a Host first: the build resolves `gift-host@production-ios`, as any Release Shell does (see [Publishing](#publishing)). Then, from `metro/ai-gift-shop/apps/shell`:

```bash
ZE_SECRET_TOKEN=… pnpm dlx eas-cli@latest build -p ios --profile testing --local
pnpm dlx eas-cli@latest submit -p ios --profile testing --path build-<timestamp>.ipa
```

- **No EAS JavaScript bundle step.** EAS's "Bundle JavaScript" step runs `expo export:embed`, which doesn't run Module Federation, so the profile sets `EAS_BUILD_DISABLE_BUNDLE_JAVASCRIPT_STEP`. Xcode's bundle phase runs `bundle-mf-host` instead ([How the builds work](#how-the-builds-work)).
- **`ZE_SECRET_TOKEN`.** That bundle phase is the Shell's Zephyr build: it resolves the Host and uploads the Shell, without a terminal for Zephyr's login. Like every Shell build, it moves `gift-shell`'s `demo-ios` and `production-ios`.
- **Ruby.** Local builds run fastlane and CocoaPods from a temporary directory, so the Ruby that has them must be the global one, or must be selected with `RBENV_VERSION`.
- **Keychain.** Local builds fail if the login keychain holds another certificate with the same name as the one EAS signs with.

To build your own copy, replace in `app.json` the Expo account (`owner`), the EAS project (`extra.eas.projectId`), the Apple team (`ios.appleTeamId`) and the bundle identifier (`ios.bundleIdentifier`, and `android.package`), and in `eas.json` the Apple team (`submit.testing.ios.appleTeamId`) and the App Store Connect app (`ascAppId`).

### Update demo

`pnpm demo:ios` (or `demo:android`) shows the Host and the remote updating on a running Shell, with Maestro checking each step:

| Step | What happens                                                                                                                                                      | On screen                                                                                                                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 1    | Publishes v1 of the remote and the Host, builds a Release Shell for the simulator or emulator (only when its sources changed), installs it fresh and launches it. | `gift_host v1` on the Shop tab, `gift_recommendations v1` on a product page.                                                |
| 2    | Publishes v2 of both. v2 of the remote throws while rendering.                                                                                                    | The update prompt lists both apps. After **Restart now**: `gift_host v2`, and the Host's error card where the carousel was. |
| 3    | Pauses while you roll `gift-recommendations` back to v1 in the dashboard.                                                                                         | The prompt lists `gift_recommendations` alone. After the restart: `gift_host v2`, carousel on v1.                           |
| 4    | Publishes v3 of both, which fixes the remote.                                                                                                                     | After the restart: both on v3.                                                                                              |

For step 3, open `gift-recommendations` in the Zephyr dashboard, find the `demo-ios` or `demo-android` environment's current deployment (v2) and choose **Rollback**; the confirmation names v1, whose version name the pause message prints. Leave `gift-host` alone. Press SPACE once the dashboard shows v1 live.

Every build in the demo sets `EXPO_PUBLIC_DEMO_VERSION` (`v1` for the Shell). Expo inlines it into the Release bundles, and it decides three things: the selectors resolve `demo-${target}`, the Shell checks for updates every 10 seconds instead of every 5 minutes, and each app shows its version badge (`VersionBadge` in `@ai-gift-shop/ui`), the remote throwing on v2. Since the demo tags match only the platform, each publish moves its environment without a dashboard step; only the rollback is manual.

It needs `ZE_SECRET_TOKEN` (the builds run without a terminal, so Zephyr can't open its login), [Maestro](https://maestro.dev), and Xcode or the Android SDK. With no simulator or emulator running it offers to boot one (`ZE_IOS_SIMULATOR`, `ZE_ANDROID_AVD` pick which). The Maestro flows are in `apps/shell/e2e/flows`.

### Auto demo

`pnpm auto-demo:ios` (or `auto-demo:android`) is a shorter update demo that runs on its own. Only the Host changes, nothing happens in the dashboard, and Maestro drives the app:

| Step | What happens                                                                                                                                                           | On screen                                                                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | Boots a simulator or emulator if none is running, publishes v1 of the Host, builds a Release Shell (only when its sources changed), installs it fresh and launches it. | `gift_host v1` on the Shop tab. Maestro scrolls through the catalog and back.                                                                    |
| 2    | Pauses on v1. Then publishes v2 of the Host, a bad release: its catalog throws while rendering.                                                                        | The update prompt. After **Restart now**: `gift_host v2`, and an error card where the catalog was. The hero stays and the other tabs still open. |
| 3    | Pauses on v2. Then publishes v3, which fixes the catalog.                                                                                                              | The update prompt. After the restart: `gift_host v3` in a dark yellow theme, and Maestro scrolls through the catalog again.                      |

Press SPACE or ENTER at each pause to ship the next version.

The v2 build also sets `EXPO_PUBLIC_DEMO_BREAK=catalog`, which makes the Shop tab's catalog throw; the Shop tab catches it, so the failure stays inside the tab. The v3 build sets `EXPO_PUBLIC_DEMO_THEME=yellow`, which switches the Host's copy of `@ai-gift-shop/ui` to a dark yellow theme, so v3 is easy to tell from v1. The recommendations remote isn't published: the Host builds against whatever version `gift-recommendations@demo-<platform>` serves, and the flows stay off the product pages and the cart, which load it.

It needs what the update demo needs, and uses the same Shell build. Its Maestro flows are in `apps/shell/e2e/flows/auto-demo`.

### How the builds work

- **Commands.** `react-native bundle-mf-remote` publishes the Host and the remote, and `react-native bundle-mf-host` bundles and publishes the Shell. Both come from `zephyr-metro-plugin`, registered in each app's `react-native.config.js`. When Metro runs under one of them, `scripts/metro.cjs` wraps the config with `withZephyr`, which resolves `remoteDependencies` and rewrites the `ZE_PUBLIC_*` reads; `expo start` keeps the localhost remotes. `metro.cjs` tells the commands apart and finds the platform by reading the command line (`zephyrTarget()`), until [ZephyrCloudIO/zephyr-packages#825](https://github.com/ZephyrCloudIO/zephyr-packages/pull/825) makes `withZephyr` take both from the running command.
- **The Shell's bundle phase.** Expo's Release builds bundle with `expo export:embed`, which doesn't run Module Federation. The config plugin `apps/shell/plugins/with-federated-bundle.js` makes Xcode and Gradle run `bundle-mf-host` through React Native's CLI instead. It's temporary: [module-federation/core#5367](https://github.com/module-federation/core/pull/5367) adds the same config plugin to `@module-federation/metro-plugin-rnc-cli`.
- **Expo CLI's additions.** React Native's CLI loads the same Metro config without what Expo CLI adds to it, so `scripts/metro.cjs` adds it back for these builds: serving from the app, falling back to `expo`'s own dependencies (`expo-modules-core`, `@babel/runtime`), Expo's `ReadableStream` polyfill, and a transform cache keyed on the `EXPO_PUBLIC_*` values. It also drops four options from Expo's default config: Expo builds it with Metro 0.88.1, React Native's CLI loads it with Metro 0.87.1, and that Metro prints a `Validation Warning` for each option it doesn't know. They hold their defaults, so nothing changes. Without the polyfill, Expo's `fetch` fails on the Shell's first request with `Property 'ReadableStream' doesn't exist`. Without the cache key, a build reuses modules transformed with another value: the update demo's v3 publish shipped v2. [module-federation/core#5366](https://github.com/module-federation/core/pull/5366) makes the bundle commands add the first three themselves; the cache key stays until they also vary the transform cache by these values, so check that PR before removing it.
- **Build Env.** Builds don't set `ZE_ENV`, so they carry no Build Env (the label a tag's Build Env condition matches), and the tags' conditions (CI, branch, platform) decide which environments a build moves. [ZephyrCloudIO/zephyr-packages#824](https://github.com/ZephyrCloudIO/zephyr-packages/pull/824) adds `buildEnv` to `zephyr.config.*` (for example `buildEnv: 'production-${target}'`), so each build can carry the name `scripts/environment.cjs` picks as its Build Env and the tags can match on that.
- **The first Release Shell.** Building once without `runtimeManifest` is temporary: with [ZephyrCloudIO/zephyr-packages#827](https://github.com/ZephyrCloudIO/zephyr-packages/pull/827) and [ZephyrCloudIO/zephyr-cloud-io#4816](https://github.com/ZephyrCloudIO/zephyr-cloud-io/pull/4816), a build binds an existing environment before its first version, so an existing application needs no such build. A brand-new application still needs one build without `runtimeManifest`, which creates it.
- **The native cache.** The Shell registers `zephyr-native-cache` in `index.js` and adds its runtime plugin to its federation config. The plugin caches the Host and remote bundles, checks them for newer versions, and applies environment values and overrides; runtime plugins register globally, so it handles the Host's remote too. When it has downloaded a newer version, the Shell's update prompt (`apps/shell/src/UpdatePrompt.tsx`) lists the apps that changed and offers to restart; it sits in the Shell so it still shows when the Host or the remote is broken. Under the hood's **Check for updates** and **Reload app** call it through the Shell's `updates` service, and the Shell's **Retry** screen reloads with it, which also applies a `gift_host` override fetched during the failed launch.
